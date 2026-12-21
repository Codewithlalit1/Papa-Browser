import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { hash } from 'bcryptjs';
import { createApp } from '../dist/server/app.js';

test('admin sessions and one-device license lifecycle', async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Use a migrated disposable TEST_DATABASE_URL');
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const password = randomBytes(18).toString('hex');
  const origin = 'http://127.0.0.1:3100';
  const server = createApp(pool, origin, 'owner', await hash(password, 10)).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const client = randomBytes(12).toString('hex');
  t.after(async () => {
    server.close();
    await pool.query('DELETE FROM licenses WHERE client_name=$1', [client]);
    await pool.end();
  });
  let cookie = '';
  const call = (path, body, method = body ? 'POST' : 'GET', site = origin) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method, headers: { origin: site, cookie, 'Content-Type': 'application/json', 'X-Papa-CSRF': '1' },
      body: JSON.stringify(body),
    });
  const credentials = { username: 'owner', password };
  const dashboard = await fetch('http://127.0.0.1:' + server.address().port + '/');
  assert.equal(dashboard.status, 200);
  assert.match(await dashboard.text(), /assets\/index-.*\.js/);
  assert.equal((await call('admin/licenses')).status, 401);
  assert.equal((await call('admin/login', credentials, 'POST', 'https://other.invalid')).status, 403);
  assert.equal((await call('admin/login', { ...credentials, password: 'wrong' })).status, 401);
  const login = await call('admin/login', credentials);
  assert.equal(login.status, 204);
  assert.match(login.headers.get('set-cookie'), /HttpOnly.*SameSite=Strict/);
  cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('admin/session')).status, 200);
  const { key } = await (await call('admin/licenses', { client })).json();
  const devices = [0,1].map(() => randomBytes(32).toString('base64url'));
  const activate = device => call('license/activate', { key, device });
  assert.equal((await call('license/activate', { key: 'PB-' + devices[0], device: devices[1] })).status, 403);
  const race = await Promise.all(devices.map(activate));
  assert.deepEqual(race.map(r => r.status).sort(), [200,403]);
  const device = devices[race.findIndex(r => r.ok)];
  const { id } = await (await activate(device)).json();
  const verify = () => call('license/verify', { id, device });
  const update = action => call('admin/licenses/' + id + '/' + action, {}, 'PATCH');
  assert.equal((await verify()).status, 200);
  const list = await (await call('admin/licenses')).text();
  assert.ok(!list.includes(key) && !list.includes('license_key_hash') && !list.includes('device_id'));
  await update('revoke');
  assert.equal((await verify()).status, 403);
  assert.equal((await activate(device)).status, 403);
  await update('reactivate');
  assert.equal((await verify()).status, 200);
  await update('reset-device');
  assert.equal((await verify()).status, 403);
  const other = devices.find(value => value !== device);
  assert.equal((await activate(other)).status, 200);
  assert.equal((await verify()).status, 403);
  await pool.query("UPDATE licenses SET expires_at=now()-interval '1 second' WHERE id=$1", [id]);
  assert.equal((await activate(other)).status, 403);
  assert.equal((await call('license/verify', {id, device:other})).status, 403);
  assert.equal((await call('admin/logout', {})).status, 204);
  assert.equal((await call('admin/session')).status, 401);
  for (let i = 0; i < 7; i++) await call('admin/login', {username:'owner', password:'wrong'});
  assert.equal((await call('admin/login', credentials)).status, 429);
});
