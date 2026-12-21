// Run against a dedicated local PostgreSQL database and the normal development build.
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import assert from 'node:assert/strict';
import pg from 'pg';
import { hash } from 'bcryptjs';
import { createApp } from '../dist/server/app.js';

const origin = 'http://127.0.0.1:3100';
assert.ok(process.env.TEST_DATABASE_URL);
const db = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
const password = randomBytes(32).toString('hex');
const service = createApp(db, origin, 'fixture', await hash(password, 10)).listen(3100, '127.0.0.1');
await once(service, 'listening');
const profile = await mkdtemp(join(tmpdir(), 'papa-license-test-'));
const client = randomBytes(12).toString('hex');
let cookie = '';
async function admin(path, body, method = 'POST') {
  const response = await fetch(origin + '/api/admin/' + path, {
    method, headers: { cookie, origin, 'Content-Type': 'application/json', 'X-Papa-CSRF': '1' },
    body: JSON.stringify(body),
  });
  assert.ok(response.ok, 'Admin operation failed');
  if (path === 'login') cookie = response.headers.get('set-cookie').split(';')[0];
  if (response.status !== 204) return response.json();
}

async function waitFor(read, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await read();
    if (value) return value;
    await pause(250);
  }
  throw Error('Desktop check timed out');
}

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TEST_DATABASE_URL;
delete env.DATABASE_URL;
const child = spawn(resolve('../node_modules/electron/dist/electron.exe'),
  ['.', '--user-data-dir=' + profile, '--remote-debugging-port=0'], { cwd: resolve('..'), env, windowsHide: true });
try {
  await admin('login', { username: 'fixture', password });
  const { key } = await admin('licenses', { client });
  const { id } = (await db.query('SELECT id FROM licenses WHERE client_name=$1', [client])).rows[0];
  const port = await waitFor(async () => (await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(() => '')).split(/\r?\n/)[0]);
  const pages = async () => (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).filter(p => p.type === 'page');
  const activation = await waitFor(async () => (await pages()).find(p => p.url.startsWith('data:text/html')));
  assert.ok(!(await pages()).some(p => p.url === 'papa://app/'));
  const socket = new WebSocket(activation.webSocketDebuggerUrl);
  await once(socket, 'open');
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: {
    expression: "document.querySelector('input').value=" + JSON.stringify(key) + ";document.querySelector('form').requestSubmit()",
  }}));
  await waitFor(async () => (await pages()).some(p => p.url === 'papa://app/'));
  socket.close();
  assert.ok(!(await readFile(join(profile,'activation.bin'))).includes(key));
  console.log('Activated through the desktop UI. Waiting for the 60-second verification.');
  await admin('licenses/' + id + '/revoke', {}, 'PATCH');
  await waitFor(async () => {
    const list = await pages();
    return list.some(p => p.url.startsWith('data:text/html')) && !list.some(p => p.url === 'papa://app/');
  }, 75000);
  console.log('Revocation closed the browser and restored activation.');
} finally {
  child.kill();
  if (cookie) await admin('logout', {});
  await db.query('DELETE FROM licenses WHERE client_name=$1', [client]);
  service.close();
  await db.end();
}
