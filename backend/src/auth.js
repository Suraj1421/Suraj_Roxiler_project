import jwt from 'jsonwebtoken';
import { query } from './db.js';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET || 'dev-secret',
    { expiresIn: '1d' }
  );
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required.' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    const user = await query('SELECT id, name, email, address, role FROM users WHERE id = $1', [payload.id]);
    if (!user.rows[0]) return res.status(401).json({ message: 'Invalid session.' });
    req.user = user.rows[0];
    next();
  } catch {
    res.status(401).json({ message: 'Invalid session.' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    next();
  };
}
