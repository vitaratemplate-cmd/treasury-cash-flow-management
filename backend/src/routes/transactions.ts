import express from 'express';
import mongoose from 'mongoose';
import Transaction from '../models/Transaction';
import BankAccount from '../models/BankAccount';
import Category from '../models/Category';
import { requireRole, READ, WRITE } from '../middleware/auth';
import { ok, fail, wrap, pageParams, pageMeta, bag } from '../utils/http';
import { suggestCategory, learnRule } from '../services/ai/categorize';
import { startOfDay, addDays } from '../utils/dates';

const router = express.Router();

const populate = q => q.populate('account', 'name bankName color').populate('category', 'name color type');

const buildFilter = query => {
  const filter = bag();
  // aggregate() does not cast strings to ObjectId, so cast here. An invalid id matches nothing.
  const toId = v => (mongoose.isValidObjectId(v) ? new mongoose.Types.ObjectId(String(v)) : null);
  if (query.account) filter.account = toId(query.account);
  if (query.category) filter.category = toId(query.category);
  if (query.type) filter.type = query.type;
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = startOfDay(query.from);
    if (query.to) filter.date.$lt = addDays(startOfDay(query.to), 1);
  }
  if (query.q) {
    const rx = new RegExp(String(query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ description: rx }, { payee: rx }, { reference: rx }];
  }
  return filter;
};

export { buildFilter };

router.get('/', requireRole(...READ), wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = buildFilter(req.query);
  const [items, total, sums] = await Promise.all([
    populate(Transaction.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit)).lean(),
    Transaction.countDocuments(filter),
    Transaction.aggregate([{ $match: filter }, { $group: { _id: '$type', total: { $sum: '$amount' } } }])
  ]);
  const inflow = (sums.find(s => s._id === 'inflow') || {}).total || 0;
  const outflow = (sums.find(s => s._id === 'outflow') || {}).total || 0;
  return ok(res, { items, pagination: pageMeta(page, limit, total), totals: { inflow, outflow, net: inflow - outflow } });
}));

// AI suggestion for a description (used by the add-transaction form)
router.post('/suggest-category', requireRole(...WRITE), wrap(async (req, res) => {
  const { description, payee, type } = req.body || {};
  const s = await suggestCategory({ description, payee, type });
  return ok(res, s.category ? { categoryId: s.category._id, categoryName: s.category.name, confidence: s.confidence, source: s.source } : null);
}));

router.post('/', requireRole(...WRITE), wrap(async (req, res) => {
  const { account, date, description, payee, amount, type, category, reference } = req.body || {};
  if (!(await BankAccount.exists({ _id: account }))) return fail(res, 400, 'Choose a valid account');
  const data = Object.assign(bag(), { account, date: date ? new Date(date) : new Date(), description, payee: payee || '', amount: Number(amount), type, reference: reference || '' });
  if (category) {
    data.category = category;
    data.categorySource = 'manual';
  } else {
    const s = await suggestCategory({ description, payee, type });
    if (s.category) {
      data.category = s.category._id;
      data.categorySource = s.source;
      data.aiConfidence = s.confidence;
    }
  }
  const tx = await Transaction.create(data);
  return ok(res, await populate(Transaction.findById(tx._id)).lean(), 'Transaction added', 201);
}));

router.put('/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const existing = await Transaction.findById(req.params.id);
  if (!existing) return fail(res, 404, 'Transaction not found');
  const { account, date, description, payee, amount, type, category, reference } = req.body || {};
  const update = Object.assign(bag(), { account, description, payee, type, reference });
  if (date) update.date = new Date(date);
  if (amount !== undefined) update.amount = Number(amount);
  Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);
  if (category && String(category) !== String(existing.category)) {
    update.category = category;
    update.categorySource = 'manual';
    update.aiConfidence = 1;
    // learn from the correction
    await learnRule({ payee: payee !== undefined ? payee : existing.payee, description: description || existing.description }, category);
  }
  const tx = await Transaction.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
  return ok(res, await populate(Transaction.findById(tx._id)).lean(), 'Transaction updated');
}));

router.delete('/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const tx = await Transaction.findById(req.params.id);
  if (!tx) return fail(res, 404, 'Transaction not found');
  if (tx.payment) return fail(res, 409, 'This transaction was created by a payment and cannot be deleted');
  await tx.deleteOne();
  return ok(res, { id: req.params.id }, 'Transaction deleted');
}));

// ---- CSV import (CSV text is sent in the JSON body, no file upload) ----
const parseCsv = text => {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(x => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows;
};

const num = v => {
  const n = parseFloat(String(v || '').replace(/[₹,\s]/g, '').replace(/^\((.*)\)$/, '-$1'));
  return Number.isFinite(n) ? n : 0;
};

const parseDate = v => {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); // dd/mm/yyyy
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12));
  m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

router.post('/import/preview', requireRole(...WRITE), wrap(async (req, res) => {
  const { csv } = req.body || {};
  if (!csv || typeof csv !== 'string') return fail(res, 400, 'CSV text is required');
  if (csv.length > 2 * 1024 * 1024) return fail(res, 413, 'CSV is too large (2 MB max)');
  const table = parseCsv(csv);
  if (table.length < 2) return fail(res, 400, 'The CSV needs a header row and at least one data row');
  const header = table[0].map(h => h.trim().toLowerCase());
  const find = (...names) => header.findIndex(h => names.some(n => h === n || h.includes(n)));
  const iDate = find('date');
  const iDesc = find('description', 'narration', 'details', 'particulars');
  const iPayee = find('payee', 'party', 'counterparty');
  const iAmount = header.findIndex(h => h === 'amount' || h === 'amt');
  const iDebit = find('debit', 'withdrawal');
  const iCredit = find('credit', 'deposit');
  const iType = header.findIndex(h => h === 'type');
  if (iDate < 0 || iDesc < 0 || (iAmount < 0 && iDebit < 0 && iCredit < 0)) {
    return fail(res, 400, 'Could not find columns. Expected: date, description and amount (or debit/credit). Optional: payee, type.');
  }
  const rows = [];
  const errors = [];
  for (let r = 1; r < table.length && rows.length < 500; r++) {
    const line = table[r];
    const date = parseDate(line[iDate]);
    const description = (line[iDesc] || '').trim();
    let type = null;
    let amount = 0;
    if (iDebit >= 0 || iCredit >= 0) {
      const debit = iDebit >= 0 ? num(line[iDebit]) : 0;
      const credit = iCredit >= 0 ? num(line[iCredit]) : 0;
      if (credit > 0) { type = 'inflow'; amount = credit; }
      else if (debit > 0) { type = 'outflow'; amount = debit; }
    } else {
      const raw = num(line[iAmount]);
      amount = Math.abs(raw);
      const t = iType >= 0 ? String(line[iType] || '').toLowerCase() : '';
      if (t.startsWith('in') || t.startsWith('cr')) type = 'inflow';
      else if (t.startsWith('out') || t.startsWith('dr')) type = 'outflow';
      else type = raw < 0 ? 'outflow' : 'inflow';
    }
    if (!date || !description || !amount || !type) {
      errors.push({ line: r + 1, message: 'Missing or invalid date, description or amount' });
      continue;
    }
    const payee = iPayee >= 0 ? (line[iPayee] || '').trim() : '';
    const s = await suggestCategory({ description, payee, type });
    const duplicate = await Transaction.exists({ date: { $gte: startOfDay(date), $lt: addDays(startOfDay(date), 1) }, amount, type, description });
    rows.push({
      date: date.toISOString(),
      description,
      payee,
      amount,
      type,
      categoryId: s.category ? String(s.category._id) : '',
      suggestedCategoryId: s.category ? String(s.category._id) : '',
      confidence: s.confidence,
      source: s.source,
      duplicate: !!duplicate
    });
  }
  return ok(res, { rows, errors, categories: await Category.find().select('name type color').sort({ name: 1 }).lean() });
}));

router.post('/import', requireRole(...WRITE), wrap(async (req, res) => {
  const { account, rows } = req.body || {};
  if (!(await BankAccount.exists({ _id: account }))) return fail(res, 400, 'Choose a valid account');
  if (!Array.isArray(rows) || !rows.length) return fail(res, 400, 'No rows to import');
  if (rows.length > 500) return fail(res, 400, 'Import at most 500 rows at a time');
  let created = 0;
  let learned = 0;
  for (const row of rows) {
    const corrected = row.categoryId && row.categoryId !== row.suggestedCategoryId;
    await Transaction.create({
      account,
      date: new Date(row.date),
      description: row.description,
      payee: row.payee || '',
      amount: Number(row.amount),
      type: row.type,
      category: row.categoryId || undefined,
      categorySource: corrected ? 'manual' : row.source === 'rule' ? 'rule' : 'ai',
      aiConfidence: corrected ? 1 : Number(row.confidence) || 0
    });
    created++;
    if (corrected) {
      await learnRule({ payee: row.payee, description: row.description }, row.categoryId);
      learned++;
    }
  }
  return ok(res, { created, learned }, `${created} transactions imported`, 201);
}));

export default router;
