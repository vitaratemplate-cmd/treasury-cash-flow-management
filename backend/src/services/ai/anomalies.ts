import { bag } from '../../utils/http';
import Transaction from '../../models/Transaction';
import Payment from '../../models/Payment';
import { addDays, daysBetween, niceDate, mean, stdev, money, norm } from '../../utils/dates';

export const loadOutflowHistory = async () =>
  Transaction.find({ type: 'outflow', date: { $gte: addDays(new Date(), -180) } })
    .select('payee description amount date category')
    .lean();

const keyOf = t => norm(t.payee || t.description);

// Checks one amount against history. Used on payment creation and by the dashboard scan.
export const evaluate = (item, history, otherPayments) => {
  const flags = [];
  const key = norm(item.payee);
  const amount = Number(item.amount);
  const date = item.date || new Date();
  if (!key || !amount) return flags;

  // 1. Duplicate: same payee + (almost) same amount within 7 days
  const dup = [
    ...history.map(h => ({ key: keyOf(h), amount: h.amount, date: h.date, from: 'transaction' })),
    ...otherPayments.map(p => ({ key: norm(p.payee), amount: p.amount, date: p.dueDate, from: 'payment' }))
  ].find(o => o.key === key && Math.abs(o.amount - amount) < 0.5 && Math.abs(daysBetween(o.date, date)) <= 7);
  if (dup) {
    flags.push({
      code: 'duplicate',
      severity: 'high',
      message: `Possible duplicate: ${money(amount)} to ${item.payee} already ${dup.from === 'payment' ? 'scheduled' : 'paid'} on ${niceDate(dup.date)}.`
    });
  }

  // 2. Outlier vs this payee's history, or vs the category when the payee is new
  const payeeAmounts = history.filter(h => keyOf(h) === key).map(h => h.amount);
  if (payeeAmounts.length >= 4) {
    const m = mean(payeeAmounts);
    const limit = m + Math.max(3 * stdev(payeeAmounts), 0.5 * m);
    if (amount > limit) {
      flags.push({
        code: 'outlier',
        severity: 'high',
        message: `${money(amount)} is ${(amount / m).toFixed(1)}× the usual ${money(m)} paid to ${item.payee}.`
      });
    }
  } else if (item.categoryId) {
    const catAmounts = history.filter(h => String(h.category) === String(item.categoryId)).map(h => h.amount);
    if (catAmounts.length >= 8) {
      const m = mean(catAmounts);
      if (amount > m + 3 * stdev(catAmounts) && amount > 2 * m) {
        flags.push({
          code: 'outlier',
          severity: 'medium',
          message: `${money(amount)} is unusually large for this category (average ${money(m)}).`
        });
      }
    }
  }

  // 3. New payee
  if (payeeAmounts.length === 0 && !otherPayments.some(p => norm(p.payee) === key)) {
    flags.push({
      code: 'new_payee',
      severity: 'low',
      message: `First payment to ${item.payee}. Verify bank details before approving.`
    });
  }
  return flags;
};

export const checkPayment = async (item, excludeId = null) => {
  const history = await loadOutflowHistory();
  const filter = Object.assign(bag(), { status: { $ne: 'rejected' } });
  if (excludeId) filter._id = { $ne: excludeId };
  const others = await Payment.find(filter).select('payee amount dueDate').lean();
  return evaluate(
    { payee: item.payee, amount: item.amount, date: item.dueDate, categoryId: item.categoryId },
    history,
    others
  );
};

// Scan open payments and last-30-day outflows
export const scanAnomalies = async () => {
  const history = await loadOutflowHistory();
  const payments = await Payment.find({ status: { $in: ['pending', 'approved'] } })
    .populate('category', 'name')
    .lean();
  const allPayments = await Payment.find({ status: { $ne: 'rejected' } }).select('payee amount dueDate').lean();
  const results = [];

  payments.forEach(p => {
    const others = allPayments.filter(o => String(o._id) !== String(p._id));
    const flags = evaluate({ payee: p.payee, amount: p.amount, date: p.dueDate, categoryId: p.category && p.category._id }, history, others);
    if (flags.length) {
      results.push({ kind: 'payment', refId: p._id, payee: p.payee, amount: p.amount, date: p.dueDate, status: p.status, flags });
    }
  });

  const cutoff = addDays(new Date(), -30);
  history
    .filter(h => h.date >= cutoff)
    .forEach(h => {
      // compare against older history only
      const older = history.filter(o => String(o._id) !== String(h._id) && o.date < h.date);
      const flags = evaluate({ payee: h.payee || h.description, amount: h.amount, date: h.date, categoryId: h.category }, older, [])
        .filter(f => f.code !== 'new_payee');
      if (flags.length) {
        results.push({ kind: 'transaction', refId: h._id, payee: h.payee || h.description, amount: h.amount, date: h.date, flags });
      }
    });

  const rank = { high: 3, medium: 2, low: 1 };
  results.sort((a, b) => Math.max(...b.flags.map(f => rank[f.severity])) - Math.max(...a.flags.map(f => rank[f.severity])));
  return results;
};
