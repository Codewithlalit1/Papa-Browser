const { spawnSync } = require('node:child_process');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const electron = require('electron');

const profile = mkdtempSync(join(tmpdir(), 'papa-cookie-smoke-'));
for (const phase of ['seed', 'verify']) {
  const result = spawnSync(electron, ['.', '--smoke-test', `--smoke-profile=${profile}`, `--smoke-cookies=${phase}`], {
    stdio: 'inherit',
    windowsHide: true,
    timeout: 20000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('Persistent website cookies survived restart and were cleared.');
