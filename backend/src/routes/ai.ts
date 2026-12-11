import express from 'express';
import { requireRole, READ, WRITE } from '../middleware/auth';
import { ok, wrap } from '../utils/http';
import { buildAlerts } from '../services/ai/alerts';
import { scanAnomalies, checkPayment } from '../services/ai/anomalies';
import { suggestCategory } from '../services/ai/categorize';

const router = express.Router();

router.get('/alerts', requireRole(...READ), wrap(async (req, res) => {
  const { alerts } = await buildAlerts();
  return ok(res, { items: alerts });
}));

router.get('/anomalies', requireRole(...READ), wrap(async (req, res) => ok(res, { items: await scanAnomalies() })));

router.post('/categorize', requireRole(...WRITE), wrap(async (req, res) => {
  const { description, payee, type } = req.body || {};
  const s = await suggestCategory({ description, payee, type });
  return ok(res, s.category ? { categoryId: s.category._id, categoryName: s.category.name, confidence: s.confidence, source: s.source } : null);
}));

// Used by the payment form to warn before saving
router.post('/check-payment', requireRole(...WRITE), wrap(async (req, res) => {
  const { payee, amount, dueDate, category } = req.body || {};
  if (!payee || !amount) return ok(res, { flags: [] });
  const flags = await checkPayment({ payee, amount: Number(amount), dueDate: dueDate ? new Date(dueDate) : new Date(), categoryId: category });
  return ok(res, { flags });
}));

export default router;
