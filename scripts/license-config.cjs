const { writeFileSync } = require('node:fs');
const origin = process.env.PAPA_LICENSE_URL || 'http://127.0.0.1:3100';
const graceSeconds = Number(process.env.PAPA_GRACE_SECONDS ?? 300);
const url = new URL(origin);
if (url.origin !== origin || (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1'))) {
  throw new Error('Use an HTTPS origin without paths or a trailing slash.');
}
if (!Number.isInteger(graceSeconds) || graceSeconds < 0 || graceSeconds > 3600) {
  throw new Error('PAPA_GRACE_SECONDS must be between 0 and 3600.');
}
writeFileSync('dist/main/license-config.json', JSON.stringify({ origin, graceSeconds }));
