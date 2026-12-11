import express from 'express';
import Category from '../models/Category';
import { requireRole, READ, WRITE } from '../middleware/auth';
import { ok, wrap } from '../utils/http';

const router = express.Router();

router.get('/', requireRole(...READ), wrap(async (req, res) => {
  const items = await Category.find().sort({ type: 1, name: 1 }).lean();
  return ok(res, { items });
}));

router.post('/', requireRole(...WRITE), wrap(async (req, res) => {
  const { name, type, color } = req.body || {};
  const category = await Category.create({ name, type, color });
  return ok(res, category, 'Category created', 201);
}));

export default router;
