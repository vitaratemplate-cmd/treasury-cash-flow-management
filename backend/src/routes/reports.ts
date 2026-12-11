import express from 'express';
import Transaction from '../models/Transaction';
import { requireRole, READ } from '../middleware/auth';
import { ok, wrap, bag } from '../utils/http';
import { startOfDay, addDays, dayKey } from '../utils/dates';
import { buildFilter } from './transactions';

const router = express.Router();

const range = query => {
  const to = query.to ? startOfDay(query.to) : startOfDay(new Date());
  const from = query.from ? startOfDay(query.from) : addDays(to, -89);
  return { from, to };
};

const periodKey = (date, groupBy) => {
  const d = new Date(date);
  if (groupBy === 'month') return d.toISOString().slice(0, 7);
  if (groupBy === 'week') {
    const day = d.getUTCDay() || 7;
    return dayKey(addDays(d, 1 - day)); // Monday
  }
  return dayKey(d);
};

router.get('/summary', requireRole(...READ), wrap(async (req, res) => {
  const { from, to } = range(req.query);
  const groupBy = ['day', 'week', 'month'].includes(req.query.groupBy) ? req.query.groupBy : 'month';
  const txs = await Transaction.find({ date: { $gte: from, $lt: addDays(to, 1) } })
    .populate('category', 'name color')
    .select('date amount type category')
    .lean();

  const totals = { inflow: 0, outflow: 0, net: 0, count: txs.length };
  const cats = bag();
  const periods = bag();
  txs.forEach(t => {
    totals[t.type] += t.amount;
    const cname = t.category ? t.category['name'] : 'Uncategorised';
    const ckey = `${t.type}|${cname}`;
    cats[ckey] = cats[ckey] || { name: cname, type: t.type, color: t.category ? t.category['color'] : '#8A9694', total: 0, count: 0 };
    cats[ckey].total += t.amount;
    cats[ckey].count += 1;
    const pk = periodKey(t.date, groupBy);
    periods[pk] = periods[pk] || { period: pk, inflow: 0, outflow: 0, net: 0 };
    periods[pk][t.type] += t.amount;
  });
  totals.net = totals.inflow - totals.outflow;
  Object.keys(periods).forEach(k => {
    periods[k].net = periods[k].inflow - periods[k].outflow;
  });
  return ok(res, {
    from,
    to,
    groupBy,
    totals,
    byCategory: Object.keys(cats).map(k => cats[k]).sort((a, b) => b.total - a.total),
    byPeriod: Object.keys(periods).map(k => periods[k]).sort((a, b) => (a.period < b.period ? -1 : 1))
  });
}));

const esc = v => {
  const s = String(v === undefined || v === null ? '' : v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

router.get('/export', requireRole(...READ), wrap(async (req, res) => {
  const { from, to } = range(req.query);
  const filter = buildFilter({ ...req.query, from: dayKey(from), to: dayKey(to) });
  const txs = await Transaction.find(filter)
    .populate('account', 'name')
    .populate('category', 'name')
    .sort({ date: -1 })
    .limit(5000)
    .lean();
  const lines = ['Date,Account,Description,Payee,Category,Type,Amount'];
  txs.forEach(t =>
    lines.push([dayKey(t.date), t.account ? t.account['name'] : '', t.description, t.payee, t.category ? t.category['name'] : '', t.type, t.amount].map(esc).join(','))
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="cash-flow-${dayKey(from)}-to-${dayKey(to)}.csv"`);
  return res.status(200).send(lines.join('\n'));
}));

export default router;
