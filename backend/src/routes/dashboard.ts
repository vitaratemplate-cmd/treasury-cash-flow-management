import express from 'express';
import Transaction from '../models/Transaction';
import Payment from '../models/Payment';
import { requireRole, READ } from '../middleware/auth';
import { ok, wrap, bag } from '../utils/http';
import { accountsWithBalance, totalCash } from '../utils/balances';
import { buildAlerts } from '../services/ai/alerts';
import { startOfDay, addDays, dayKey } from '../utils/dates';

const router = express.Router();

router.get('/', requireRole(...READ), wrap(async (req, res) => {
  const today = startOfDay(new Date());
  const tomorrow = addDays(today, 1);
  const accounts = await accountsWithBalance();
  const total = totalCash(accounts);

  const sumDay = async (from, to) => {
    const rows = await Transaction.aggregate([
      { $match: { date: { $gte: from, $lt: to } } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]);
    const inflow = (rows.find(r => r._id === 'inflow') || {}).total || 0;
    const outflow = (rows.find(r => r._id === 'outflow') || {}).total || 0;
    return { inflow, outflow, net: inflow - outflow, count: rows.reduce((s, r) => s + r.count, 0) };
  };
  const todayStats = await sumDay(today, tomorrow);
  const yesterdayStats = await sumDay(addDays(today, -1), today);

  // 30-day balance trend, rebuilt backwards from today's balance
  const from = addDays(today, -29);
  const daily = await Transaction.aggregate([
    { $match: { date: { $gte: from, $lt: tomorrow } } },
    { $group: { _id: { d: { $dateToString: { format: '%Y-%m-%d', date: '$date' } }, type: '$type' }, total: { $sum: '$amount' } } }
  ]);
  const net = bag();
  const flows = bag();
  daily.forEach(r => {
    const sign = r._id.type === 'inflow' ? 1 : -1;
    net[r._id.d] = (net[r._id.d] || 0) + sign * r.total;
    flows[r._id.d] = flows[r._id.d] || { inflow: 0, outflow: 0 };
    flows[r._id.d][r._id.type] += r.total;
  });
  const trend = [];
  let running = total;
  for (let i = 0; i < 30; i++) {
    const key = dayKey(addDays(today, -i));
    trend.unshift({ date: key, balance: Math.round(running), inflow: (flows[key] || {}).inflow || 0, outflow: (flows[key] || {}).outflow || 0 });
    running -= net[key] || 0;
  }

  const upcoming = await Payment.find({ status: { $in: ['pending', 'approved'] } })
    .populate('account', 'name')
    .sort({ dueDate: 1 })
    .limit(6)
    .lean();
  const upcomingTotal = await Payment.aggregate([
    { $match: { status: { $in: ['pending', 'approved'] } } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);

  const { alerts, forecast, anomalies } = await buildAlerts();
  const lowest = forecast.weeks.reduce((m, w) => (w.closing < m.closing ? w : m), forecast.weeks[0]);

  return ok(res, {
    totalBalance: total,
    accounts: accounts.filter(a => a.status !== 'closed').map(a => ({ id: a._id, name: a.name, bankName: a.bankName, balance: a.balance, color: a.color, status: a.status })),
    today: todayStats,
    yesterday: yesterdayStats,
    trend,
    upcomingPayments: upcoming,
    upcomingTotal: upcomingTotal[0] ? upcomingTotal[0].total : 0,
    upcomingCount: upcomingTotal[0] ? upcomingTotal[0].count : 0,
    alerts,
    anomalyCount: anomalies.length,
    threshold: forecast.threshold,
    runwayLowest: { closing: lowest.closing, weekStart: lowest.start },
    forecastPreview: forecast.weeks.map(w => ({ start: w.start, closing: w.closing, low: w.low, high: w.high }))
  });
}));

export default router;
