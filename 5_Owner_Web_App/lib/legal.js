'use strict';
// Privacy, terms, refunds and contact pages (needed by Indian law and by Razorpay). They describe what this app really does.
// Your business details come from BUSINESS_NAME, BUSINESS_ADDRESS, SUPPORT_EMAIL and SUPPORT_PHONE.
// These are starting drafts: have them checked before you charge money.
const config = require('./config');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const who = () => {
  const x = config.business;
  return { name: x.name || '[add your business name]', address: x.address || '[add your business address]', email: x.email || '[add your support email]', phone: x.phone || '[add your support phone]' };
};

const PAGES = {
  privacy: ['Privacy policy', (w) => `
<p>ScrollMyMenu is run by ${w.name}. This page says what we keep, why, and how to remove it.</p>
<h2>Store owners</h2>
<ul><li>Your mobile number, to log you in.</li><li>Your menu: names, prices, descriptions, labels, pictures, offers, your logo and the links you add.</li><li>Your subscription status. Payments are taken by Razorpay; we never see or keep card or bank details.</li></ul>
<p>When you upload a menu, photos are sent to Google Cloud Vision to read the text, and the text is sent to Anthropic (Claude) to organise it into a menu. We do not keep the photos. The text is kept for up to 24 hours so you can retry.</p>
<h2>People who view a menu</h2>
<ul><li>We do not ask for your name or number, and you do not log in.</li><li>Your saved list and your own rating are kept on your phone.</li><li>We count visits, item views, saves, searches and button taps, without identifying you.</li><li>If you rate a store, the stars, answers and comment go to that store. To stop abuse we keep a scrambled code of your connection that changes every day, not the address itself.</li></ul>
<h2>Cookies</h2><p>Only what is needed to keep a store owner logged in. No advertising or tracking cookies.</p>
<h2>How long</h2><p>Menu data: until you delete your account. Visit counts: 60 days. Ratings: the latest 500 for each store.</p>
<h2>Your choices</h2><p>A store owner can delete the account, the menu, pictures, counts and ratings at any time under Settings. For anything else, or a complaint, write to ${w.email}. We reply within 30 days.</p>`],
  terms: ['Terms of use', (w) => `
<p>These terms are between you and ${w.name}, which runs ScrollMyMenu.</p>
<ul><li>You may use it to publish the menu of a business you are allowed to represent.</li><li>You are responsible for your menu being correct, including prices, food labels such as veg or non-veg, allergens and offers. Text read from a photo can contain mistakes: check it before you print the QR code.</li><li>Do not upload unlawful, misleading or other people's copyrighted material.</li><li>We may remove a menu that breaks these terms.</li><li>We work to keep the service running but cannot promise it is never interrupted, and we are not liable for lost business.</li><li>Ratings and comments are shown only to the store they are about.</li></ul>
<p>These terms follow the law of India.</p>`],
  refunds: ['Cancellation and refunds', (w) => `
<ul><li>The paid plan renews automatically, monthly or yearly, until you cancel.</li><li>Cancel any time under Settings. Paid features stay until the end of the period you have paid for.</li><li>Payments already made are not refunded, except a duplicate or wrong charge: write to ${w.email} within 7 days.</li><li>Approved refunds go back to the way you paid, usually within 5 to 7 working days.</li></ul>`],
  contact: ['Contact us', (w) => `<p><b>${w.name}</b><br>${w.address}</p><p>Email: ${w.email}<br>Phone: ${w.phone}</p>`]
};

function page(kind) {
  if (!PAGES[kind]) return null;
  const w = Object.fromEntries(Object.entries(who()).map(([k, v]) => [k, esc(v)]));
  const [title, body] = PAGES[kind];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · ScrollMyMenu</title>
<style>body{margin:0;background:#0F0E0C;color:#F5F1EA;font-family:system-ui,Segoe UI,Roboto,sans-serif;line-height:1.6}main{max-width:640px;margin:0 auto;padding:28px 20px 48px}h1{font-size:28px}h2{font-size:18px;margin-top:28px}a{color:#FFD24A}nav{display:flex;flex-wrap:wrap;gap:16px;margin-top:36px;font-size:14px}</style></head>
<body><main><h1>${title}</h1>${body(w)}<nav>${Object.entries(PAGES).map(([k, v]) => `<a href="/${k}">${v[0]}</a>`).join('')}<a href="/">ScrollMyMenu</a></nav></main></body></html>`;
}

module.exports = { page, kinds: Object.keys(PAGES) };
