import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User';
import { requireRole, ADMIN } from '../middleware/auth';
import { ok, fail, wrap, bag } from '../utils/http';

const router = express.Router();

const shape = u => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, isActive: u.isActive, isDemo: u.isDemo, createdAt: u.createdAt });

router.get('/', requireRole(...ADMIN), wrap(async (req, res) => {
  const users = await User.find().sort({ createdAt: 1 }).lean();
  return ok(res, { items: users.map(shape) });
}));

router.post('/', requireRole(...ADMIN), wrap(async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!password || String(password).length < 8) return fail(res, 400, 'Password must be at least 8 characters');
  const user = await User.create({ name, email, role, password: bcrypt.hashSync(String(password), 10) });
  return ok(res, shape(user), 'User created', 201);
}));

router.patch('/:id', requireRole(...ADMIN), wrap(async (req, res) => {
  const { role, isActive } = req.body || {};
  if (req.params.id === req.user.id && (isActive === false || (role && role !== 'admin'))) {
    return fail(res, 400, 'You cannot disable or demote your own account');
  }
  const update = bag();
  if (role) update.role = role;
  if (typeof isActive === 'boolean') update.isActive = isActive;
  const user = await User.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
  if (!user) return fail(res, 404, 'User not found');
  return ok(res, shape(user), 'User updated');
}));

export default router;
