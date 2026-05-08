import mysql from 'mysql2/promise';
import { dbConfig, pool, query } from './db.js';

const server = await mysql.createConnection({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  multipleStatements: true
});

await server.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
await server.end();

const sql = `
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(60) NOT NULL CONSTRAINT chk_users_name_length CHECK (CHAR_LENGTH(name) BETWEEN 20 AND 60),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  address VARCHAR(400) NOT NULL,
  role ENUM('ADMIN', 'USER', 'OWNER') NOT NULL DEFAULT 'USER',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stores (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(60) NOT NULL CONSTRAINT chk_stores_name_length CHECK (CHAR_LENGTH(name) BETWEEN 20 AND 60),
  email VARCHAR(255) NOT NULL UNIQUE,
  address VARCHAR(400) NOT NULL,
  owner_id CHAR(36),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_stores_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ratings (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id CHAR(36) NOT NULL,
  store_id CHAR(36) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (user_id, store_id),
  CONSTRAINT fk_ratings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ratings_store FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_name ON users(name);
CREATE INDEX idx_stores_name ON stores(name);
CREATE INDEX idx_ratings_store ON ratings(store_id);
`;

for (const statement of sql.split(';').map((part) => part.trim()).filter(Boolean)) {
  try {
    await query(statement);
  } catch (error) {
    if (error.code !== 'ER_DUP_KEYNAME') throw error;
  }
}

await query("UPDATE users SET name = CONCAT(name, ' User Account') WHERE CHAR_LENGTH(name) < 20");
await query("UPDATE stores SET name = CONCAT(name, ' Store Location') WHERE CHAR_LENGTH(name) < 20");

const constraintUpdates = [
  ['users', 'chk_users_name_length', 'CHECK (CHAR_LENGTH(name) BETWEEN 20 AND 60)'],
  ['stores', 'chk_stores_name_length', 'CHECK (CHAR_LENGTH(name) BETWEEN 20 AND 60)']
];

for (const [table, constraintName, constraintSql] of constraintUpdates) {
  const constraints = await query(
    `SELECT CONSTRAINT_NAME
     FROM information_schema.CHECK_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = $1
       AND CONSTRAINT_NAME IN ($2, CONCAT($3, '_chk_1'))`,
    [dbConfig.database, constraintName, table]
  );

  for (const constraint of constraints.rows) {
    await query(`ALTER TABLE ${table} DROP CHECK ${constraint.CONSTRAINT_NAME}`);
  }

  await query(`ALTER TABLE ${table} ADD CONSTRAINT ${constraintName} ${constraintSql}`);
}

await pool.end();
console.log('MySQL database migrated');
