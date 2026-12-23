'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Phone = require('../public/phone.js');
const Keyboard = require('../public/keyboard.js');

test('phone: only 10 digits, the country code is fixed and never typed', () => {
  assert.equal(Phone.digits('98765 43210'), '9876543210');
  assert.equal(Phone.digits('abc98765-43210xyz'), '9876543210');
  assert.equal(Phone.digits('98765432109999'), '9876543210'); // never more than 10
  assert.equal(Phone.digits(''), '');
  assert.equal(Phone.digits(null), '');
  // pasted or auto-filled with a country code or a leading zero
  assert.equal(Phone.digits('+91 98765 43210'), '9876543210');
  assert.equal(Phone.digits('919876543210'), '9876543210');
  assert.equal(Phone.digits('09876543210'), '9876543210');
  // a real number that merely starts with 91 or 0-like digits is untouched while it is 10 digits
  assert.equal(Phone.digits('9123456789'), '9123456789');
  assert.equal(Phone.digits('91234567890'), '9123456789'); // an 11th digit typed after a number that starts with 91 is just ignored
});

test('phone: formatting, validity, and what is sent', () => {
  assert.equal(Phone.format('98'), '98');
  assert.equal(Phone.format('98765'), '98765');
  assert.equal(Phone.format('987654'), '98765 4');
  assert.equal(Phone.format('9876543210'), '98765 43210');
  assert.equal(Phone.valid('9876543210'), true);
  assert.equal(Phone.valid('6000000000'), true);
  assert.equal(Phone.valid('5876543210'), false); // Indian mobile numbers start with 6-9
  assert.equal(Phone.valid('987654321'), false);
  assert.equal(Phone.valid('98765432100'), false);
  assert.equal(Phone.e164('9876543210'), '+919876543210');
});

test('phone: the caret stays after the digit being edited when the box is reformatted', () => {
  assert.equal(Phone.caretAfter('98765 43210', 0), 0);
  assert.equal(Phone.caretAfter('98765 43210', 5), 5);
  assert.equal(Phone.caretAfter('98765 43210', 6), 7); // jumps over the space
  assert.equal(Phone.caretAfter('98765 43210', 10), 11);
  assert.equal(Phone.caretAfter('98', 2), 2);
});

test('keyboard: how much of the page it covers', () => {
  assert.equal(Keyboard.offset(800, { height: 800, offsetTop: 0, scale: 1 }), 0); // no keyboard
  assert.equal(Keyboard.offset(800, { height: 500, offsetTop: 0, scale: 1 }), 300); // Android Chrome: only the visual viewport shrinks
  assert.equal(Keyboard.offset(800, { height: 480, offsetTop: 40, scale: 1 }), 280); // iPhone Safari: the page also scrolls
  assert.equal(Keyboard.offset(500, { height: 500, offsetTop: 0, scale: 1 }), 0); // the browser already resized the page itself
  assert.equal(Keyboard.offset(800, { height: 400, offsetTop: 0, scale: 2 }), 0); // pinch zoom is not a keyboard
  assert.equal(Keyboard.offset(800, null), 0); // old browsers
  assert.equal(Keyboard.offset(800, { height: 900, offsetTop: 0, scale: 1 }), 0); // never negative
});
