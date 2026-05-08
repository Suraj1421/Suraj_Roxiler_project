import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { query } from './db.js';
import { requireAuth, requireRole, signToken } from './auth.js';
import { validatePassword, validateStorePayload, validateUserPayload } from './validation.js';

const app = express();
const port = process.env.PORT || 4000;
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const sortMap = {
  name: 'name',
  email: 'email',
  address: 'address',
  role: 'role',
  rating: 'rating'
};

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  }
}));
app.use(express.json());

function orderClause(sortBy = 'name', sortDir = 'asc', allowed = sortMap) {
  const field = allowed[sortBy] || 'name';
  const dir = String(sortDir).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return `${field} ${dir}`;
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/signup', async (req, res) => {
  const errors = validateUserPayload(req.body);
  if (errors.length) return res.status(400).json({ message: errors.join(' ') });

  const hash = await bcrypt.hash(req.body.password, 10);
  try {
    await query(
      `INSERT INTO users (name, email, password_hash, address, role)
       VALUES ($1, $2, $3, $4, 'USER')`,
      [req.body.name, req.body.email.toLowerCase(), hash, req.body.address]
    );
    const result = await query('SELECT id, name, email, address, role FROM users WHERE email = $1', [req.body.email.toLowerCase()]);
    res.status(201).json({ token: signToken(result.rows[0]), user: result.rows[0] });
  } catch (error) {
    console.error('Signup failed:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email already exists.' });
    }
    res.status(500).json({ message: 'Signup failed because the database is not available.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const result = await query('SELECT * FROM users WHERE email = $1', [(req.body.email || '').toLowerCase()]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password_hash))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  const safeUser = { id: user.id, name: user.name, email: user.email, address: user.address, role: user.role };
  res.json({ token: signToken(user), user: safeUser });
});

app.get('/api/me', requireAuth, (req, res) => res.json({ user: req.user }));

app.patch('/api/me/password', requireAuth, async (req, res) => {
  const errors = validatePassword(req.body.password);
  if (errors.length) return res.status(400).json({ message: errors.join(' ') });
  const hash = await bcrypt.hash(req.body.password, 10);
  await query('UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [hash, req.user.id]);
  res.json({ message: 'Password updated.' });
});

app.get('/api/admin/dashboard', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const [users, stores, ratings] = await Promise.all([
    query('SELECT COUNT(*) AS count FROM users'),
    query('SELECT COUNT(*) AS count FROM stores'),
    query('SELECT COUNT(*) AS count FROM ratings')
  ]);
  res.json({
    totalUsers: users.rows[0].count,
    totalStores: stores.rows[0].count,
    totalRatings: ratings.rows[0].count
  });
});

app.post('/api/admin/users', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const errors = validateUserPayload(req.body, { allowRole: true });
  if (errors.length) return res.status(400).json({ message: errors.join(' ') });
  const hash = await bcrypt.hash(req.body.password, 10);
  try {
    await query(
      `INSERT INTO users (name, email, password_hash, address, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.body.name, req.body.email.toLowerCase(), hash, req.body.address, req.body.role]
    );
    const result = await query('SELECT id, name, email, address, role FROM users WHERE email = $1', [req.body.email.toLowerCase()]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('User creation failed:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email already exists.' });
    }
    res.status(500).json({ message: 'User creation failed because the database is not available.' });
  }
});

app.get('/api/admin/users', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { name = '', email = '', address = '', role = '', sortBy = 'name', sortDir = 'asc' } = req.query;
  const roleFilter = role ? 'AND u.role = $4' : '';
  const params = [`%${name}%`, `%${email}%`, `%${address}%`];
  if (role) params.push(role);
  const result = await query(
    `SELECT u.id, u.name, u.email, u.address, u.role,
      COALESCE(ROUND(AVG(r.rating), 2), 0) AS rating
     FROM users u
     LEFT JOIN stores s ON s.owner_id = u.id
     LEFT JOIN ratings r ON r.store_id = s.id
     WHERE u.name LIKE $1 AND u.email LIKE $2 AND u.address LIKE $3 ${roleFilter}
     GROUP BY u.id
     ORDER BY ${orderClause(sortBy, sortDir, { name: 'u.name', email: 'u.email', address: 'u.address', role: 'u.role', rating: 'rating' })}`,
    params
  );
  res.json(result.rows);
});

app.post('/api/admin/stores', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const errors = validateStorePayload(req.body);
  if (errors.length) return res.status(400).json({ message: errors.join(' ') });
  try {
    await query(
      `INSERT INTO stores (name, email, address, owner_id)
       VALUES ($1, $2, $3, $4)`,
      [req.body.name, req.body.email.toLowerCase(), req.body.address, req.body.ownerId || null]
    );
    const result = await query('SELECT id, name, email, address, owner_id FROM stores WHERE email = $1', [req.body.email.toLowerCase()]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Store creation failed:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Store email already exists.' });
    }
    res.status(500).json({ message: 'Store creation failed because the database is not available.' });
  }
});

app.get('/api/stores', requireAuth, async (req, res) => {
  const { name = '', email = '', address = '', sortBy = 'name', sortDir = 'asc' } = req.query;
  const result = await query(
    `SELECT s.id, s.name, s.email, s.address,
      COALESCE(ROUND(AVG(r.rating), 2), 0) AS rating,
      MAX(CASE WHEN r.user_id = $1 THEN r.rating END) AS user_rating
     FROM stores s
     LEFT JOIN ratings r ON r.store_id = s.id
     WHERE s.name LIKE $2 AND s.email LIKE $3 AND s.address LIKE $4
     GROUP BY s.id
     ORDER BY ${orderClause(sortBy, sortDir, { name: 's.name', email: 's.email', address: 's.address', rating: 'rating' })}`,
    [req.user.id, `%${name}%`, `%${email}%`, `%${address}%`]
  );
  res.json(result.rows);
});

app.post('/api/stores/:id/rating', requireAuth, requireRole('USER'), async (req, res) => {
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
  }
  await query(
    `INSERT INTO ratings (user_id, store_id, rating)
     VALUES ($1, $2, $3)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), updated_at = CURRENT_TIMESTAMP`,
    [req.user.id, req.params.id, rating]
  );
  const result = await query('SELECT id, rating FROM ratings WHERE user_id = $1 AND store_id = $2', [req.user.id, req.params.id]);
  res.json(result.rows[0]);
});

app.get('/api/owner/dashboard', requireAuth, requireRole('OWNER'), async (req, res) => {
  const store = await query('SELECT id, name FROM stores WHERE owner_id = $1 LIMIT 1', [req.user.id]);
  if (!store.rows[0]) return res.json({ store: null, averageRating: 0, ratings: [] });

  const ratings = await query(
    `SELECT u.id, u.name, u.email, u.address, r.rating, r.updated_at
     FROM ratings r
     JOIN users u ON u.id = r.user_id
     WHERE r.store_id = $1
     ORDER BY r.updated_at DESC`,
    [store.rows[0].id]
  );
  const avg = await query('SELECT COALESCE(ROUND(AVG(rating), 2), 0) AS rating FROM ratings WHERE store_id = $1', [store.rows[0].id]);
  res.json({ store: store.rows[0], averageRating: avg.rows[0].rating, ratings: ratings.rows });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Unexpected server error.' });
});

app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
