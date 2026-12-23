'use strict';
// Sends one real code to your own phone, to check the SMS settings: npm run sms-test -- 98XXXXXXXX
const config = require('../lib/config');
const { sendSms } = require('../lib/sms');
const digits = String(process.argv[2] || '').replace(/\D/g, '');
if (digits.length < 10) { console.log('Usage: npm run sms-test -- your10digitnumber'); process.exit(1); }
const to = '+' + (digits.length === 10 ? config.defaultCountryCode + digits : digits);
sendSms(to, '123456 is your ScrollMyMenu code. It works for 5 minutes. Do not share it.', '123456')
  .then(() => console.log(`Sent with "${config.sms.provider}". Check the phone for 123456.`))
  .catch((e) => { console.error('Not sent:', e.message); process.exit(1); });
