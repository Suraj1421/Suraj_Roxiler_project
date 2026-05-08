import bcrypt from 'bcryptjs';
import { pool, query } from './db.js';

const passwordHash = await bcrypt.hash('Password@123', 10);

const users = [
  ['System Administrator Demo', 'admin@example.com', '18 Admin Avenue, Central Business District', 'ADMIN'],
  ['Normal User Account Demo', 'user@example.com', '42 User Street, Residential Sector', 'USER'],
  ['Store Owner Account Demo', 'owner@example.com', '77 Owner Road, Market Quarter', 'OWNER']
];

for (const [name, email, address, role] of users) {
  await query(
    `INSERT IGNORE INTO users (name, email, password_hash, address, role)
     VALUES ($1, $2, $3, $4, $5)`,
    [name, email, passwordHash, address, role]
  );
}

const owner = await query('SELECT id FROM users WHERE email = $1', ['owner@example.com']);
const normal = await query('SELECT id FROM users WHERE email = $1', ['user@example.com']);

await query(
  `INSERT IGNORE INTO stores (name, email, address, owner_id)
   VALUES ($1, $2, $3, $4)`,
  ['Downtown Grocery Market', 'store@example.com', '11 Main Market Road, Downtown', owner.rows[0].id]
);

const store = await query('SELECT id FROM stores WHERE email = $1', ['store@example.com']);
await query(
  `INSERT INTO ratings (user_id, store_id, rating)
   VALUES ($1, $2, $3)
   ON DUPLICATE KEY UPDATE rating = VALUES(rating), updated_at = CURRENT_TIMESTAMP`,
  [normal.rows[0].id, store.rows[0].id, 4]
);

await pool.end();
console.log('MySQL database seeded');
