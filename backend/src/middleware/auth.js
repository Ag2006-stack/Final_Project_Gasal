import jwt from 'jsonwebtoken';
import { fail } from '../utils/response.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return fail(res, 401, 'UNAUTHORIZED', 'Authentication required.');

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return fail(res, 401, 'INVALID_TOKEN', 'Session expired. Please log in again.');
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return fail(res, 403, 'FORBIDDEN', 'Admin role required.');
  }
  next();
}