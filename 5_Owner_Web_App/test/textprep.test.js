'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { tidyText } = require('../lib/textprep');

test('keeps categories, items, prices and descriptions; drops everything else', () => {
  const raw = [
    'THE GREEN CAFÉ', 'Call us: 98765 43210', 'www.greencafe.in', 'GSTIN 29ABCDE1234F1Z5', 'FSSAI Lic No 12345678901234',
    '', '-----', 'STARTERS', 'Paneer Tikka ₹220', 'Smoky cottage cheese, mint dip', 'Paneer Tikka ₹220',
    'चाय 20', 'Follow us on Instagram @greencafe', 'Taxes extra as applicable', 'Biryani Rs 250', 'Order: +91 98765 43210', 'STARTERS'
  ].join('\n');
  const out = tidyText(raw).split('\n');
  assert.deepEqual(out, ['THE GREEN CAFÉ', 'STARTERS', 'Paneer Tikka ₹220', 'Smoky cottage cheese, mint dip', 'Paneer Tikka ₹220', 'चाय 20', 'Biryani Rs 250']);
});

test('a price line is never mistaken for a phone number', () => {
  assert.deepEqual(tidyText('Family Feast Rs 1,299\nCombo 9876543210 ₹499').split('\n'), ['Family Feast Rs 1,299', 'Combo 9876543210 ₹499']);
});

test('size lines repeated under several dishes are all kept', () => {
  assert.deepEqual(tidyText('Tea\nHalf 100\nCoffee\nHalf 100').split('\n'), ['Tea', 'Half 100', 'Coffee', 'Half 100']);
});

test('is capped', () => { assert.equal(tidyText('Dosa 90\n'.repeat(5) + 'Idli 40\nVada 30\nPuri 60', 20).length, 20); });
