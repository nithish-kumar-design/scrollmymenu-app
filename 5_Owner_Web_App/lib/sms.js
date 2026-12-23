'use strict';
// Sends the login code. "demo" only prints it to the server log. "msg91" and "twilio" send a real SMS.
// For India, register your sender and template (DLT) with the SMS provider before going live.
// Check a new setup with: npm run sms-test -- 98XXXXXXXX
const config = require('./config');

async function sendSms(to, text, code) {
  if (config.sms.provider === 'msg91') {
    const { authKey, templateId } = config.sms.msg91;
    if (!authKey || !templateId) throw new Error('MSG91 is not fully configured');
    const url = new URL('https://control.msg91.com/api/v5/otp');
    url.search = new URLSearchParams({ template_id: templateId, mobile: to.replace(/\D/g, ''), authkey: authKey, otp: code, otp_expiry: '5' });
    const res = await fetch(url, { method: 'POST', headers: { authkey: authKey, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(15000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.type === 'error') throw new Error('SMS provider error ' + res.status + (data.message ? ': ' + data.message : ''));
    return;
  }
  if (config.sms.provider === 'twilio') {
    const { sid, token, from } = config.sms.twilio;
    if (!sid || !token || !from) throw new Error('Twilio is not fully configured');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: from, Body: text }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error('SMS provider error ' + res.status);
    return;
  }
  console.log(`[demo sms] to ${to}: ${text}`);
}

module.exports = { sendSms };
