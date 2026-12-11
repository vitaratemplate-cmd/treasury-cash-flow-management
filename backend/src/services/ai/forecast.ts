import Transaction from '../../models/Transaction';
import ForecastItem from '../../models/ForecastItem';
import Payment from '../../models/Payment';
import { accountsWithBalance, totalCash, getSettings } from '../../utils/balances';
import { addDays, addMonths, startOfDay, daysBetween, median, stdev, norm } from '../../utils/dates';

// ---- 1. Recurring pattern detection (same payee, steady amount, steady interval) ----
export const detectRecurring = (history, today) => {
  const groups = {};
  history.forEach(t => {
    const key = `${t.type}|${norm(t.payee || t.description).slice(0, 40)}`;
    (groups[key] = groups[key] || []).push(t);
  });
  const patterns = [];
  const recurringIds = new Set();
  Object.keys(groups).forEach(key => {
    const list = groups[key].sort((a, b) => a.date - b.date);
    if (list.length < 3) return;
    const gaps = [];
    for (let i = 1; i < list.length; i++) gaps.push(daysBetween(list[i - 1].date, list[i].date));
    const gap = median(gaps);
    let interval = null;
    if (gap >= 6 && gap <= 8) interval = { kind: 'weekly', days: 7 };
    else if (gap >= 13 && gap <= 15) interval = { kind: 'biweekly', days: 14 };
    else if (gap >= 26 && gap <= 35) interval = { kind: 'monthly', days: 30 };
    if (!interval) return;
    const amounts = list.map(t => t.amount);
    const amt = median(amounts);
    if (!amt || (Math.max(...amounts) - Math.min(...amounts)) / amt > 0.35) return;
    const last = list[list.length - 1];
    if (daysBetween(last.date, today) > interval.days * 1.6) return; // lapsed
    list.forEach(t => recurringIds.add(String(t._id)));
    patterns.push({
      key,
      type: list[0].type,
      label: list[0].payee || list[0].description,
      amount: amt,
      interval: interval.kind,
      last: last.date,
      occurrences: list.length
    });
  });
  return { patterns, recurringIds };
};

const expandPattern = (p, today, end, strict) => {
  const out = [];
  let k = 1;
  for (let guard = 0; guard < 40; guard++, k++) {
    const d = p.interval === 'monthly' ? addMonths(p.last, k) : addDays(p.last, k * (p.interval === 'weekly' ? 7 : 14));
    if (d > end) break;
    if (d < today) {
      if (!strict && daysBetween(d, today) <= 3) out.push(today); // slightly late: expect it today
      continue;
    }
    out.push(d);
  }
  return out;
};

const expandItem = (item, today, end, strict) => {
  const dates = [];
  const first = startOfDay(item.expectedDate);
  if (item.recurrence === 'none') dates.push(first);
  else {
    for (let k = 0; k < 60; k++) {
      const d = item.recurrence === 'weekly' ? addDays(first, 7 * k) : addMonths(first, k);
      if (d > end) break;
      dates.push(d);
    }
  }
  return dates
    .map(d => (d < today ? (strict || item.recurrence !== 'none' ? null : today) : d))
    .filter(Boolean)
    .filter(d => d <= end);
};

// ---- 2. Projection core: used for the live forecast and for the backtest ----
export const projectWeeks = ({ today, weeks, history, items, payments, startBalance, strict }) => {
  const end = addDays(today, weeks * 7 - 1);
  const { patterns, recurringIds } = detectRecurring(history, today);

  // Events from manual items and open payments
  const events = [];
  items.forEach(i => {
    if (i.status === 'cancelled') return;
    expandItem(i, today, end, strict).forEach(d =>
      events.push({ date: d, type: i.type, amount: i.amount, label: i.title, source: 'manual' })
    );
  });
  payments.forEach(p => {
    if (p.status === 'rejected') return;
    let d = startOfDay(p.dueDate);
    if (d < today) {
      if (strict) return;
      d = today;
    }
    if (d <= end) events.push({ date: d, type: 'outflow', amount: p.amount, label: p.payee, source: 'payment' });
  });

  // AI-predicted recurring events, skipped when the user already entered the same thing
  patterns.forEach(p => {
    expandPattern(p, today, end, strict).forEach(d => {
      const covered = events.some(e => {
        if (e.source === 'ai' || e.type !== p.type) return false;
        const a = norm(e.label);
        const b = norm(p.label);
        const sameName = a && b && (a.includes(b) || b.includes(a) || a.split(' ')[0] === b.split(' ')[0]);
        return sameName && Math.abs(daysBetween(e.date, d)) <= 6 && Math.abs(e.amount / p.amount - 1) <= 0.3;
      });
      if (!covered) events.push({ date: d, type: p.type, amount: p.amount, label: p.label, source: 'ai' });
    });
  });

  // Baseline for irregular flow: recency-weighted weekly averages of non-recurring transactions (12 weeks)
  const bins = [];
  for (let w = 0; w < 12; w++) bins.push({ inflow: 0, outflow: 0 });
  history.forEach(t => {
    if (recurringIds.has(String(t._id))) return;
    const w = Math.floor(daysBetween(t.date, today) - 1) / 7;
    const idx = Math.floor(w);
    if (idx < 0 || idx > 11) return;
    bins[idx][t.type] += t.amount;
  });
  let wsum = 0;
  let wIn = 0;
  let wOut = 0;
  bins.forEach((b, i) => {
    const wt = 12 - i;
    wsum += wt;
    wIn += b.inflow * wt;
    wOut += b.outflow * wt;
  });
  const baseIn = history.length ? wIn / wsum : 0;
  const baseOut = history.length ? wOut / wsum : 0;
  const baseSd = stdev(bins.map(b => b.inflow - b.outflow));

  const result = [];
  let balance = startBalance;
  let cumVar = 0;
  for (let i = 0; i < weeks; i++) {
    const start = addDays(today, i * 7);
    const wEnd = addDays(start, 6);
    const wEvents = events.filter(e => e.date >= start && e.date <= wEnd);
    const inflow = wEvents.filter(e => e.type === 'inflow').reduce((s, e) => s + e.amount, 0) + baseIn;
    const outflow = wEvents.filter(e => e.type === 'outflow').reduce((s, e) => s + e.amount, 0) + baseOut;
    const opening = balance;
    balance = opening + inflow - outflow;
    cumVar += baseSd * baseSd + wEvents.filter(e => e.source === 'ai').reduce((s, e) => s + (0.1 * e.amount) ** 2, 0);
    const band = Math.sqrt(cumVar);
    result.push({
      index: i,
      start,
      end: wEnd,
      opening: Math.round(opening),
      inflow: Math.round(inflow),
      outflow: Math.round(outflow),
      net: Math.round(inflow - outflow),
      closing: Math.round(balance),
      low: Math.round(balance - band),
      high: Math.round(balance + band),
      baselineInflow: Math.round(baseIn),
      baselineOutflow: Math.round(baseOut),
      events: wEvents
        .sort((a, b) => b.amount - a.amount)
        .map(e => ({ date: e.date, type: e.type, amount: Math.round(e.amount), label: e.label, source: e.source }))
    });
  }
  return { weeks: result, patterns };
};

// ---- 3. Public builder ----
export const buildForecast = async () => {
  const today = startOfDay(new Date());
  const settings = await getSettings();
  const accounts = await accountsWithBalance();
  const startBalance = totalCash(accounts);

  const history = await Transaction.find({ date: { $gte: addDays(today, -120), $lt: today } })
    .select('type payee description amount date')
    .lean();
  const items = await ForecastItem.find({ status: { $ne: 'cancelled' } }).populate('category', 'name').lean();
  const payments = await Payment.find({ status: { $ne: 'rejected' } }).lean();

  const open = items.filter(i => i.status === 'expected');
  const openPayments = payments.filter(p => p.status === 'pending' || p.status === 'approved');
  const { weeks, patterns } = projectWeeks({ today, weeks: 13, history, items: open, payments: openPayments, startBalance, strict: false });

  // Backtest: what would the model have predicted for each of the last 6 weeks vs what happened
  const accuracy = [];
  for (let w = 6; w >= 1; w--) {
    const ws = addDays(today, -7 * w);
    const we = addDays(ws, 6);
    const past = await Transaction.find({ date: { $gte: addDays(ws, -120), $lte: we } })
      .select('type payee description amount date')
      .lean();
    const before = past.filter(t => t.date < ws);
    const actualTx = past.filter(t => t.date >= ws && t.date <= we);
    const inWeekItems = items.filter(i => i.recurrence === 'none' && i.expectedDate >= ws && i.expectedDate <= we);
    const inWeekPayments = payments.filter(p => p.dueDate >= ws && p.dueDate <= we);
    const proj = projectWeeks({ today: ws, weeks: 1, history: before, items: inWeekItems, payments: inWeekPayments, startBalance: 0, strict: true }).weeks[0];
    const actualIn = actualTx.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0);
    const actualOut = actualTx.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0);
    accuracy.push({
      start: ws,
      end: we,
      forecastNet: proj.net,
      actualNet: Math.round(actualIn - actualOut),
      variance: Math.round(actualIn - actualOut - proj.net),
      forecastInflow: proj.inflow,
      forecastOutflow: proj.outflow,
      actualInflow: Math.round(actualIn),
      actualOutflow: Math.round(actualOut)
    });
  }
  // Accuracy = 1 - total absolute error / total actual gross flow (WAPE), over the backtest weeks
  const absErr = accuracy.reduce((t, a) => t + Math.abs(a.forecastInflow - a.actualInflow) + Math.abs(a.forecastOutflow - a.actualOutflow), 0);
  const gross = accuracy.reduce((t, a) => t + a.actualInflow + a.actualOutflow, 0);
  const accuracyPct = gross > 0 ? Math.max(0, Math.round((1 - absErr / gross) * 100)) : null;

  return {
    asOf: today,
    startBalance: Math.round(startBalance),
    threshold: settings.alertThreshold,
    weeks,
    patterns: patterns.map(p => ({ label: p.label, type: p.type, amount: Math.round(p.amount), interval: p.interval, occurrences: p.occurrences })),
    accuracy,
    accuracyPct
  };
};
