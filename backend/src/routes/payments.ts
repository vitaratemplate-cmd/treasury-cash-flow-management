import express from 'express';
import Payment from '../models/Payment';
import Transaction from '../models/Transaction';
import BankAccount from '../models/BankAccount';
import { requireRole, READ, WRITE, ADMIN } from '../middleware/auth';
import { ok, fail, wrap, pageParams, pageMeta, bag } from '../utils/http';
import { checkPayment } from '../services/ai/anomalies';
import { suggestCategory } from '../services/ai/categorize';
import { startOfDay } from '../utils/dates';

const router = express.Router();

const populate = q =>
  q.populate('account', 'name bankName').populate('category', 'name color').populate('createdBy', 'name').populate('approvedBy', 'name');

// Highest existing number + 1. Numeric collation keeps PAY-10000 above PAY-9999.
const nextReference = async () => {
  const last = await Payment.findOne()
    .collation({ locale: 'en', numericOrdering: true })
    .sort({ reference: -1 })
    .select('reference')
    .lean();
  const n = last ? parseInt(String(last.reference).replace(/\D/g, ''), 10) || 1000 : 1000;
  return `PAY-${n + 1}`;
};

router.get('/', requireRole(...READ), wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = bag();
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.payee = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [items, total, counts] = await Promise.all([
    populate(Payment.find(filter).sort({ dueDate: 1 }).skip(skip).limit(limit)).lean(),
    Payment.countDocuments(filter),
    Payment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$amount' } } }])
  ]);
  return ok(res, { items, pagination: pageMeta(page, limit, total), summary: counts });
}));

router.get('/upcoming', requireRole(...READ), wrap(async (req, res) => {
  const items = await populate(Payment.find({ status: { $in: ['pending', 'approved'] } }).sort({ dueDate: 1 }).limit(10)).lean();
  return ok(res, { items });
}));

router.post('/', requireRole(...WRITE), wrap(async (req, res) => {
  const { payee, amount, dueDate, account, category, notes } = req.body || {};
  if (!(await BankAccount.exists({ _id: account }))) return fail(res, 400, 'Choose a valid account');
  let categoryId = category;
  if (!categoryId) {
    const s = await suggestCategory({ payee, description: notes || '', type: 'outflow' });
    categoryId = s.category ? s.category._id : undefined;
  }
  const anomalies = await checkPayment({ payee, amount: Number(amount), dueDate: new Date(dueDate), categoryId });
  // Retry if two requests pick the same reference at the same moment
  let payment = null;
  for (let attempt = 0; attempt < 5 && !payment; attempt++) {
    try {
      payment = await Payment.create({
        reference: await nextReference(),
        payee,
        amount: Number(amount),
        dueDate: startOfDay(dueDate),
        account,
        category: categoryId,
        notes: notes || '',
        createdBy: req.user.id,
        anomalies
      });
    } catch (err) {
      if (!(err && err.code === 11000) || attempt === 4) throw err;
    }
  }
  return ok(res, await populate(Payment.findById(payment._id)).lean(), 'Payment created', 201);
}));

router.put('/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return fail(res, 404, 'Payment not found');
  if (payment.status !== 'pending') return fail(res, 409, 'Only pending payments can be edited');
  const { payee, amount, dueDate, account, category, notes } = req.body || {};
  if (payee !== undefined) payment.payee = payee;
  if (amount !== undefined) payment.amount = Number(amount);
  if (dueDate) payment.dueDate = startOfDay(dueDate);
  if (account) payment.account = account;
  if (category) payment.category = category;
  if (notes !== undefined) payment.notes = notes;
  payment.set('anomalies', await checkPayment({ payee: payment.payee, amount: payment.amount, dueDate: payment.dueDate, categoryId: payment.category }, payment._id));
  await payment.save();
  return ok(res, await populate(Payment.findById(payment._id)).lean(), 'Payment updated');
}));

router.delete('/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return fail(res, 404, 'Payment not found');
  if (payment.status === 'paid' || payment.status === 'approved') return fail(res, 409, 'Approved or paid payments cannot be deleted');
  await payment.deleteOne();
  return ok(res, { id: req.params.id }, 'Payment deleted');
}));

// Approve: admin only, and never your own payment (segregation of duties)
router.patch('/:id/approve', requireRole(...ADMIN), wrap(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return fail(res, 404, 'Payment not found');
  if (payment.status !== 'pending') return fail(res, 409, 'Only pending payments can be approved');
  if (String(payment.createdBy) === req.user.id) return fail(res, 403, 'You cannot approve a payment you created');
  payment.status = 'approved';
  payment.approvedBy = req.user.id;
  payment.approvedAt = new Date();
  await payment.save();
  return ok(res, await populate(Payment.findById(payment._id)).lean(), 'Payment approved');
}));

router.patch('/:id/reject', requireRole(...ADMIN), wrap(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return fail(res, 404, 'Payment not found');
  if (payment.status !== 'pending') return fail(res, 409, 'Only pending payments can be rejected');
  payment.status = 'rejected';
  await payment.save();
  return ok(res, await populate(Payment.findById(payment._id)).lean(), 'Payment rejected');
}));

// Paying creates the outflow transaction, which is what moves the account balance
router.patch('/:id/pay', requireRole(...WRITE), wrap(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return fail(res, 404, 'Payment not found');
  if (payment.status !== 'approved') return fail(res, 409, 'Only approved payments can be paid');
  const tx = await Transaction.create({
    account: payment.account,
    date: new Date(),
    description: `Payment ${payment.reference} to ${payment.payee}`,
    payee: payment.payee,
    amount: payment.amount,
    type: 'outflow',
    category: payment.category,
    categorySource: 'manual',
    aiConfidence: 1,
    payment: payment._id,
    reference: payment.reference
  });
  payment.status = 'paid';
  payment.paidAt = new Date();
  payment.transaction = tx._id;
  await payment.save();
  return ok(res, await populate(Payment.findById(payment._id)).lean(), 'Payment marked as paid');
}));

export default router;
