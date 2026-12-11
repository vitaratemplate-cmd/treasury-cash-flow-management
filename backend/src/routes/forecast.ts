import express from 'express';
import ForecastItem from '../models/ForecastItem';
import { requireRole, READ, WRITE } from '../middleware/auth';
import { ok, fail, wrap, bag } from '../utils/http';
import { buildForecast } from '../services/ai/forecast';

const router = express.Router();

router.get('/', requireRole(...READ), wrap(async (req, res) => ok(res, await buildForecast())));

router.get('/items', requireRole(...READ), wrap(async (req, res) => {
  const items = await ForecastItem.find().populate('category', 'name color').sort({ expectedDate: 1 }).lean();
  return ok(res, { items });
}));

router.post('/items', requireRole(...WRITE), wrap(async (req, res) => {
  const { title, type, amount, expectedDate, category, recurrence, notes } = req.body || {};
  const item = await ForecastItem.create({ title, type, amount: Number(amount), expectedDate: new Date(expectedDate), category: category || undefined, recurrence, notes });
  return ok(res, item, 'Forecast item added', 201);
}));

router.put('/items/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const { title, type, amount, expectedDate, category, recurrence, status, notes } = req.body || {};
  const update = Object.assign(bag(), { title, type, category: category || undefined, recurrence, status, notes });
  if (amount !== undefined) update.amount = Number(amount);
  if (expectedDate) update.expectedDate = new Date(expectedDate);
  Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);
  const item = await ForecastItem.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
  if (!item) return fail(res, 404, 'Forecast item not found');
  return ok(res, item, 'Forecast item updated');
}));

router.delete('/items/:id', requireRole(...WRITE), wrap(async (req, res) => {
  const item = await ForecastItem.findByIdAndDelete(req.params.id);
  if (!item) return fail(res, 404, 'Forecast item not found');
  return ok(res, { id: req.params.id }, 'Forecast item deleted');
}));

export default router;
