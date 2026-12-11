import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import { authenticate } from '../middleware/auth';
import { ok, fail, wrap } from '../utils/http';

const router = express.Router();

const publicUser = u => ({ id: String(u._id), name: u.name, email: u.email, role: u.role });

router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return fail(res, 400, 'Email and password are required');
  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!user || !bcrypt.compareSync(String(password), user.password)) return fail(res, 401, 'Invalid email or password');
  if (!user.isActive) return fail(res, 403, 'This account is disabled');
  const token = jwt.sign({ id: String(user._id), role: user.role }, process.env.JWT_SECRET || '', { expiresIn: '12h' });
  return ok(res, { token, user: publicUser(user) }, 'Signed in');
}));

router.get('/me', authenticate, wrap(async (req, res) => {
  const user = await User.findById(req.user.id).lean();
  return ok(res, { user: publicUser(user) });
}));

// Development only: lists seeded demo accounts so the login screen can offer quick sign-in
router.get('/demo-credentials', wrap(async (req, res) => {
  if (process.env.NODE_ENV === 'production') return fail(res, 403, 'Not available in production');
  const users = await User.find({ isDemo: true }).sort({ role: 1 }).lean();
  const descriptions = {
    admin: 'Full access, approves payments, manages users',
    treasurer: 'Manages accounts, transactions, forecast and payments. Cannot approve',
    viewer: 'Read-only access'
  };
  return ok(res, users.map(u => ({ role: u.role, email: u.email, password: u.demoPassword, description: descriptions[u.role] || '' })));
}));

export default router;
