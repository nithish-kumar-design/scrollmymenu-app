'use strict';
// The entry file for hosts, and for `npm start`. It opens the database (if DATABASE_URL is set) BEFORE anything reads data.
const config = require('./lib/config');
const persist = require('./lib/persist');
const mb = () => Math.round(process.memoryUsage().rss / 1048576) + ' MB';

(async () => {
  await persist.init({ dataDir: config.dataDir }); // if the database cannot be reached, stop here: never start empty
  delete require.cache[require.resolve('./server')]; // when started as `node server.js`, load it afresh, after the database
  const { createApp } = require('./server');
  const db = require('./lib/db');
  const stats = require('./lib/stats');
  const billing = require('./lib/billing');

  const providers = `sms:${config.sms.provider} · menu reading:${config.extract.provider} · photos:${config.images.provider} · storage:${persist.active() ? 'database' : 'files'} · payments:${billing.enabled() ? 'razorpay' : 'off'}`;
  createApp().listen(config.port, () => console.log(`ScrollMyMenu owner app on port ${config.port}, data in ${persist.active() ? 'the database' : config.dataDir}, memory ${mb()}${config.testMode ? ', private test mode' : ''}\n  ${providers}`));
  if (config.production) {
    if (!persist.active()) console.warn('WARNING: no DATABASE_URL. Menus are kept in files on this one server, with no off-server backup.');
    if (billing.enabled() && !config.billing.webhookSecret) console.warn('WARNING: RAZORPAY_WEBHOOK_SECRET is not set, so renewals will not be noticed.');
    if (!config.business.name || !config.business.email) console.warn('WARNING: set BUSINESS_NAME and SUPPORT_EMAIL, they appear on the privacy and terms pages.');
  }

  // So the host's logs say WHY the app stopped, and nothing saved a moment ago is lost
  let stopping = false;
  const stop = async (why, code) => {
    if (stopping) return;
    stopping = true;
    console.log(`stopping: ${why}, memory ${mb()}`);
    const hard = setTimeout(() => process.exit(code), 8000);
    try { db.flush(); stats.flush(); await persist.close(); } catch (e) { console.error('not everything was saved on exit:', e.message); }
    clearTimeout(hard);
    process.exit(code);
  };
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => stop('received ' + sig, 0));
  process.on('uncaughtException', (e) => { console.error('crash (uncaught):', (e && e.stack) || e); stop('crash', 1); });
  process.on('unhandledRejection', (e) => console.error('unhandled rejection:', (e && e.stack) || e));
  process.on('exit', (c) => console.log(`exit code ${c}, memory ${mb()}`));
})().catch((e) => { console.error('could not start:', e.message); process.exit(1); });
