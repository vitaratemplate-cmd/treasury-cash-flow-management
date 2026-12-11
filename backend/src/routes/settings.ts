import express from 'express';
import Setting from '../models/Setting';
import { requireRole, READ, ADMIN } from '../middleware/auth';
import { ok, fail, wrap } from '../utils/http';
import { getSettings } from '../utils/balances';

const router = express.Router();

router.get('/', requireRole(...READ), wrap(async (req, res) => ok(res, await getSettings())));

router.put('/', requireRole(...ADMIN), wrap(async (req, res) => {
  const threshold = Number(req.body && req.body.alertThreshold);
  if (!Number.isFinite(threshold) || threshold < 0) return fail(res, 400, 'Alert threshold must be a positive number');
  const s = await Setting.findOneAndUpdate({ key: 'treasury' }, { $set: { alertThreshold: threshold } }, { upsert: true, new: true });
  return ok(res, s, 'Settings saved');
}));

export default router;
