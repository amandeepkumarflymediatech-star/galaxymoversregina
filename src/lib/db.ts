import mysql from 'mysql2/promise';

declare global {
  var __mysqlPool: mysql.Pool | undefined;
  var __leadTableReady: boolean | undefined;
}

export function isMySqlConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      (process.env.MYSQL_HOST && process.env.MYSQL_USER && process.env.MYSQL_DATABASE)
  );
}

export function getPool(): mysql.Pool {
  if (!isMySqlConfigured()) {
    throw new Error('MySQL is not configured. Set DATABASE_URL or MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE.');
  }

  if (!globalThis.__mysqlPool) {
    if (process.env.DATABASE_URL) {
      globalThis.__mysqlPool = mysql.createPool({
        uri: process.env.DATABASE_URL,
        allowPublicKeyRetrieval: true,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
      });
    } else {
      globalThis.__mysqlPool = mysql.createPool({
        host: process.env.MYSQL_HOST,
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE,
        allowPublicKeyRetrieval: true,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
      });
    }
  }

  return globalThis.__mysqlPool;
}

export async function ensureLeadSubmissionsTable(): Promise<void> {
  if (globalThis.__leadTableReady) return;
  const pool = getPool();
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS lead_submissions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      form_type ENUM('quote', 'contact') NOT NULL,
      full_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NULL,
      phone VARCHAR(64) NULL,
      subject VARCHAR(255) NULL,
      service_name VARCHAR(255) NULL,
      move_type VARCHAR(128) NULL,
      pickup_address VARCHAR(512) NULL,
      dropoff_address VARCHAR(512) NULL,
      moving_date VARCHAR(64) NULL,
      comments TEXT NULL,
      payload_json JSON NOT NULL,
      email_sent TINYINT(1) NOT NULL DEFAULT 0,
      email_status VARCHAR(255) NULL,
      ip_address VARCHAR(64) NULL,
      user_agent VARCHAR(512) NULL,
      status ENUM('new', 'contacted', 'booked', 'archived') NOT NULL DEFAULT 'new',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_lead_submissions_type_created (form_type, created_at),
      KEY idx_lead_submissions_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  globalThis.__leadTableReady = true;
}
