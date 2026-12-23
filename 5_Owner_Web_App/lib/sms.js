'use strict';
// Sends the login code. "demo" only prints it to the server log. "twilio" sends a real SMS.
// For India, register your sender and template (DLT) with the SMS provider before going live.
const config = require('./config');

async function sendSms(to, text) {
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
