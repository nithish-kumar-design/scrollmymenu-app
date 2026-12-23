'use strict';
// Phone-number login with a one-time code (OTP), and a signed session cookie.
const crypto = require('crypto');
const config = require('./config');
const db = require('./db');
const { sendSms } = require('./sms');

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_AFTER_MS = 30 * 1000;
const MAX_TRIES = 5;
const SESSION_DAYS = 30;
const COOKIE = 'cv_session';

const otps = new Map(); // phone -> { hash, expires, tries, sentAt }
const sentLog = new Map(); // key -> [timestamps], for rate limits

const hmac = (s) => crypto.createHmac('sha256', config.sessionSecret).update(s).digest('base64url');
const safeEqual = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// Allow `limit` hits per `windowMs` for a key. Returns false when the limit is reached.
function allow(key, limit, windowMs) {
  const now = Date.now();
  const list = (sentLog.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= limit) { sentLog.set(key, list); return false; }
  list.push(now);
  sentLog.set(key, list);
  return true;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of sentLog) if (!v.some((t) => now - t < 86400000)) sentLog.delete(k); for (const [k, v] of otps) if (v.expires < now) otps.delete(k); }, 600000).unref();

// "98765 43210", "+91 98765 43210", "09876543210" -> "+919876543210". Returns null if it cannot be a phone number.
function normalizePhone(input) {
  let s = String(input || '').trim();
  const plus = s.startsWith('+');
  s = s.replace(/\D/g, '');
  if (!s) return null;
  if (!plus) {
    if (s.length === 10) s = config.defaultCountryCode + s;
    else if (s.length === 11 && s.startsWith('0')) s = config.defaultCountryCode + s.slice(1);
  }
  return s.length >= 8 && s.length <= 15 ? '+' + s : null;
}
const maskPhone = (p) => p.slice(0, 3) + ' ' + '•'.repeat(Math.max(0, p.length - 7)) + p.slice(-4);

async function requestOtp(phone, ip) {
  if (!allow('otp-ip:' + ip, 20, 3600000)) return { error: 'too_many', message: 'Too many attempts. Please try again in a while.' };
  if (!allow('otp-phone:' + phone, 5, 3600000)) return { error: 'too_many', message: 'Too many codes sent to this number. Please try again in an hour.' };
  const prev = otps.get(phone);
  if (prev && Date.now() - prev.sentAt < RESEND_AFTER_MS) return { error: 'wait', message: 'Please wait a few seconds before asking for another code.' };
  if (!allow('otp-all', config.sms.perDay, 86400000)) return { error: 'too_many', message: 'We cannot send more codes right now. Please try again later.' };
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  otps.set(phone, { hash: hmac(phone + ':' + code), expires: Date.now() + OTP_TTL_MS, tries: 0, sentAt: Date.now() });
  await sendSms(phone, `${code} is your ScrollMyMenu code. It works for 5 minutes. Do not share it.`, code);
  // In demo mode the code is returned so the flow can be tried without an SMS service (in production only behind the ACCESS_CODE passcode).
  return { ok: true, demoCode: config.sms.provider === 'demo' && (!config.production || config.accessCode) ? code : undefined };
}

function verifyOtp(phone, code) {
  const o = otps.get(phone);
  if (!o || o.expires < Date.now()) return { error: 'expired', message: 'That code has expired. Please ask for a new one.' };
  if (o.tries >= MAX_TRIES) { otps.delete(phone); return { error: 'locked', message: 'Too many wrong tries. Please ask for a new code.' }; }
  o.tries += 1;
  if (!safeEqual(hmac(phone + ':' + String(code || '').replace(/\D/g, '')), o.hash)) return { error: 'wrong', message: 'That code is not right. Please check and try again.' };
  otps.delete(phone);
  const owner = db.ownerByPhone(phone) || db.createOwner(phone);
  return { ok: true, owner };
}

function sessionCookie(ownerId) {
  const payload = Buffer.from(JSON.stringify({ o: ownerId, e: Date.now() + SESSION_DAYS * 86400000 })).toString('base64url');
  const value = payload + '.' + hmac(payload);
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${config.secureCookie ? '; Secure' : ''}`;
}
const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${config.secureCookie ? '; Secure' : ''}`;

function readSession(req) {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [payload, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !sig || !safeEqual(hmac(payload), sig)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return s.e > Date.now() ? db.owner(s.o) : null;
  } catch (e) { return null; }
}

function requireAuth(req, res, next) {
  const owner = readSession(req);
  if (!owner) return res.status(401).json({ error: 'login', message: 'Please log in first.' });
  req.owner = owner;
  next();
}

module.exports = { normalizePhone, maskPhone, requestOtp, verifyOtp, sessionCookie, clearCookie, readSession, requireAuth, allow };
