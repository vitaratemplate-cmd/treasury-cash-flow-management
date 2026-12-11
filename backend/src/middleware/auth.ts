import jwt from 'jsonwebtoken';
import User from '../models/User';
import { fail } from '../utils/http';

export const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return fail(res, 401, 'Authentication required');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || '');
    const payload = typeof decoded === 'string' ? { id: '' } : decoded;
    const user = await User.findById(payload.id).lean();
    if (!user || !user.isActive) return fail(res, 401, 'Account not found or disabled');
    req.user = { id: String(user._id), name: user.name, email: user.email, role: user.role };
    next();
  } catch (err) {
    return fail(res, 401, 'Invalid or expired token');
  }
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return fail(res, 401, 'Authentication required');
  if (!roles.includes(req.user.role)) return fail(res, 403, 'You do not have permission to do this');
  next();
};

export const READ = ['admin', 'treasurer', 'viewer'];
export const WRITE = ['admin', 'treasurer'];
export const ADMIN = ['admin'];
