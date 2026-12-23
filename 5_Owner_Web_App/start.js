'use strict';
// Entry file for hosts (Hostinger and others) that load the entry file instead of running it directly.
const config = require('./lib/config');
const { createApp } = require('./server');
const db = require('./lib/db');
process.on('exit', () => { try { db.flush(); } catch (e) { console.error('db not saved on exit:', e.message); } }); // never lose the last change on a restart
const mb = () => Math.round(process.memoryUsage().rss / 1048576) + ' MB';
const providers = `sms:${config.sms.provider} · menu reading:${config.extract.provider} · photos:${config.images.provider}`;
createApp().listen(config.port, () => console.log(`ScrollMyMenu owner app on port ${config.port}, data in ${config.dataDir}, memory ${mb()}${config.testMode ? ', private test mode' : ''}\n  ${providers}`));
// So the host's logs say WHY the app stopped (it used to restart silently)
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { console.log(`stopping: received ${sig}, memory ${mb()}`); process.exit(0); });
process.on('uncaughtException', (e) => { console.error('crash (uncaught):', e && e.stack || e); process.exit(1); });
process.on('unhandledRejection', (e) => console.error('unhandled rejection:', e && e.stack || e));
process.on('exit', (c) => console.log(`exit code ${c}, memory ${mb()}`));
