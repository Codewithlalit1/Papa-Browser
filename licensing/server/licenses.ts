import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import type { Pool } from 'pg';

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function management(db: Pool) {
  const router = Router();
  router.get('/', async (_req, res) => {
    const result = await db.query(`SELECT id, client_name, license_key_prefix, created_at, expires_at,
      last_verified_at, device_id IS NOT NULL AS bound, status = 'revoked' AS revoked,
      CASE WHEN status='revoked' THEN 'revoked' WHEN expires_at <= now() THEN 'expired'
      ELSE 'active' END AS status FROM licenses ORDER BY created_at DESC`);
    res.json(result.rows);
  });
  router.post('/', async (req, res) => {
    const { client, expires } = req.body ?? {};
    if (typeof client !== 'string' || !client.trim() || client.length > 120) return res.sendStatus(400);
    if (expires != null && (typeof expires !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(expires)
        || !Number.isFinite(Date.parse(expires)) || new Date(expires).toISOString().slice(0, 10) !== expires)) {
      return res.sendStatus(400);
    }
    const end = expires ? new Date(Date.parse(expires) + 86400000) : null;
    if (end && end.getTime() <= Date.now()) return res.sendStatus(400);
    const key = 'PB-' + randomBytes(32).toString('base64url');
    await db.query(`INSERT INTO licenses(client_name, license_key_hash, license_key_prefix, expires_at)
      VALUES ($1,$2,$3,$4)`, [client.trim(), digest(key), key.slice(0, 11), end]);
    res.status(201).json({ key });
  });
  router.patch('/:id/:action', async (req, res) => {
    const { id, action } = req.params;
    if (!uuid.test(id)) return res.sendStatus(400);
    const changes = new Map([
      ['revoke', "status='revoked', revoked_at=now()"],
      ['reactivate', "status='active', revoked_at=NULL"],
      ['reset-device', 'device_id=NULL'],
    ]);
    const change = changes.get(action);
    if (!change) return res.sendStatus(404);
    const result = await db.query('UPDATE licenses SET ' + change + ' WHERE id=$1', [id]);
    res.sendStatus(result.rowCount ? 204 : 404);
  });
  return router;
}

export function desktop(db: Pool) {
  const router = Router();
  router.post('/:action', async (req, res) => {
    const { key, device, id } = req.body ?? {};
    const activate = req.params.action === 'activate';
    if (!activate && req.params.action !== 'verify') return res.sendStatus(404);
    if (typeof device !== 'string' || !/^[\w-]{43}$/.test(device)) return res.sendStatus(400);
    if (activate ? typeof key !== 'string' || !/^PB-[\w-]{43}$/.test(key)
      : typeof id !== 'string' || !uuid.test(id)) return res.sendStatus(400);
    // PostgreSQL rechecks the predicate after waiting on a concurrent activation.
    // Verification cannot reclaim a binding removed by the administrator.
    const predicate = activate ? 'license_key_hash=$1 AND (device_id IS NULL OR device_id=$2)' : 'id=$1 AND device_id=$2';
    const result = await db.query(`UPDATE licenses SET device_id=$2, last_verified_at=now()
      WHERE ${predicate} AND status='active' AND (expires_at IS NULL OR expires_at>now())
      RETURNING id, expires_at AS "expiresAt", now() AS "serverTime"`, [activate ? digest(key) : id, digest(device)]);
    if (!result.rowCount) return res.status(403).json({ error: 'Access denied' });
    res.json(result.rows[0]);
  });
  return router;
}
