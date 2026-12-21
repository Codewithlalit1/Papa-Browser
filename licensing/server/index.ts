import pg from 'pg';
import { createApp } from './app.js';

const { DATABASE_URL, PUBLIC_ORIGIN, ADMIN_USERNAME, ADMIN_PASSWORD_HASH, PORT } = process.env;
if (!DATABASE_URL || !PUBLIC_ORIGIN || !ADMIN_USERNAME || !ADMIN_PASSWORD_HASH) {
  throw new Error('Missing backend environment settings. See .env.example.');
}
const db = new pg.Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 8000 });
db.on('error', () => console.error('Database connection interrupted.'));
const app = createApp(db, PUBLIC_ORIGIN, ADMIN_USERNAME, ADMIN_PASSWORD_HASH);
app.listen(Number(PORT || 3100), PUBLIC_ORIGIN.startsWith('https:') ? '0.0.0.0' : '127.0.0.1');
