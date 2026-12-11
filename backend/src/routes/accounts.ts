import express from 'express';
import BankAccount from '../models/BankAccount';
import Transaction from '../models/Transaction';
import { requireRole, READ, WRITE } from '../middleware/auth';
import { ok, fail, wrap, bag } from '../utils/http';
import { accountsWithBalance, totalCash } from '../utils/balances';

const router = express.Router();

router.get('/', requireRole(...READ), wrap(async (req, res) => {
  const items = await accountsWithBalance();
  return ok(res, { items, totalBalance: totalCash(items) });
}));

router.post('/', requireRole(...WRITE), wrap(async (req, res) => {
  const { name, bankName, accountNumber, currency, type, openingBalance, status, color } = req.body || {};
  const account = await BankAccount.create({ name, bankName, accountNumber, currency, type, openingBalance: Number(openingBalance) || 0, status, color });
  return ok(res, account, 'Account created', 201);
}));

router.put('/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const { name, bankName, accountNumber, currency, type, openingBalance, status, color } = req.body || {};
  const update = Object.assign(bag(), { name, bankName, accountNumber, currency, type, status, color });
  if (openingBalance !== undefined) update.openingBalance = Number(openingBalance) || 0;
  Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);
  const account = await BankAccount.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
  if (!account) return fail(res, 404, 'Account not found');
  return ok(res, account, 'Account updated');
}));

router.delete('/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const used = await Transaction.countDocuments({ account: req.params.id });
  if (used > 0) return fail(res, 409, 'This account has transactions. Mark it as closed instead of deleting.');
  const account = await BankAccount.findByIdAndDelete(req.params.id);
  if (!account) return fail(res, 404, 'Account not found');
  return ok(res, { id: req.params.id }, 'Account deleted');
}));

export default router;
