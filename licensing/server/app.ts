import express, { type ErrorRequestHandler } from 'express';
import { compare } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import type { Pool } from 'pg';
import { desktop, digest, management } from './licenses.js';

export function createApp(db: Pool, origin: string, username: string, hash: string) {
  const url = new URL(origin);
  const secure = url.protocol === 'https:';
  if (url.origin !== origin || (!secure && (url.protocol !== 'http:' || !['localhost','127.0.0.1'].includes(url.hostname)
    || process.env.NODE_ENV === 'production'))) throw new Error('Invalid PUBLIC_ORIGIN. Use HTTPS in production.');
  if (!username || !/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(hash)) throw new Error('Configure administrator credentials.');
  const cookie = secure ? '__Host-papa' : 'papa-admin';
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/' };
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY_HOPS === '1') app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    if (secure) {
      res.set('Strict-Transport-Security', 'max-age=31536000');
      if (!req.secure) return res.sendStatus(403);
    }
    next();
  });
  app.use('/api', express.json({ limit: '4kb' }), (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/license', rateLimit({ windowMs: 60000, limit: 180 }), desktop(db));
  const admin = express.Router();
  app.use('/api/admin', admin);
  // Require a same-origin fetch for every mutation, including login. No CORS grants.
  admin.use((req, res, next) => {
    if (req.method !== 'GET' && (req.get('origin') !== origin || req.get('X-Papa-CSRF') !== '1')) {
      return res.sendStatus(403);
    }
    next();
  });
  admin.post('/login', rateLimit({ windowMs: 900000, limit: 8, skipSuccessfulRequests: true }), async (req, res) => {
    const password = req.body?.password;
    if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72
      || !(await compare(password, hash)) || req.body?.username !== username) return res.sendStatus(401);
    const token = randomBytes(32).toString('hex');
    await db.query('DELETE FROM admin_sessions WHERE expires_at <= now()');
    await db.query("INSERT INTO admin_sessions VALUES ($1, now()+interval '8 hours')", [digest(token)]);
    res.cookie(cookie, token, { ...options, maxAge: 8 * 3600000 }).sendStatus(204);
  });
  admin.use(async (req, res, next) => {
    const token = req.headers.cookie?.split(/;\s*/).find(entry => entry.startsWith(cookie + '='))?.slice(cookie.length + 1);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return res.sendStatus(401);
    res.locals.session = digest(token);
    const found = await db.query('SELECT 1 FROM admin_sessions WHERE token_hash=$1 AND expires_at>now()', [res.locals.session]);
    if (!found.rowCount) return res.sendStatus(401);
    next();
  });
  admin.get('/session', (_req, res) => { res.json({ username }); });
  admin.post('/logout', async (_req, res) => {
    await db.query('DELETE FROM admin_sessions WHERE token_hash=$1', [res.locals.session]);
    res.clearCookie(cookie, options).sendStatus(204);
  });
  admin.use('/licenses', management(db));
  app.use(express.static('dist/public'));
  const errors: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    res.sendStatus(error.status === 400 || error.status === 413 ? error.status : 503);
  };
  app.use(errors);
  return app;
}
