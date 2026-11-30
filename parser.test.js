'use strict';
// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/parser.js');

// Saturday 28 Nov 2026, noon, so weekday maths is predictable.
const NOW = new Date(2026, 10, 28, 12, 0, 0);
const amount = text => P.parse(text, NOW).amount;

test('Indian number words', () => {
  assert.equal(amount('Mishra ji ka dedh sau likh lo'), 150);
  assert.equal(amount('dhai sau'), 250);
  assert.equal(amount('sawa sau'), 125);
  assert.equal(amount('paune do sau'), 175);
  assert.equal(amount('sade teen sau'), 350);
  assert.equal(amount('dhai hazaar'), 2500);
  assert.equal(amount('sawa do hazaar'), 2250);
  assert.equal(amount('do hazaar paanch sau'), 2500);
  assert.equal(amount('ek sau pachaas'), 150);
  assert.equal(amount('teen sau pachchis'), 325);
  assert.equal(amount('pachaas rupaye'), 50);
  assert.equal(amount('do lakh'), 200000);
  assert.equal(amount('ek lakh pachas hazaar'), 150000);
});

test('digits and English numbers', () => {
  assert.equal(amount('Gupta saab 150 rupaye likh lo'), 150);
  assert.equal(amount('Verma ji ka ₹1,500 likh do'), 1500);
  assert.equal(amount('add two hundred fifty for Raju'), 250);
  assert.equal(amount('Sharma ji ka two thousand udhaar'), 2000);
});

test('Devanagari speech output', () => {
  assert.equal(amount('मिश्रा जी का डेढ़ सौ लिख लो शनिवार तक'), 150);
  assert.equal(amount('शर्मा जी ने दो हज़ार उधार लिया'), 2000);
  assert.equal(amount('गुप्ता जी का पच्चीस रुपये'), 25);
  assert.equal(amount('वर्मा जी का 350 रुपये'), 350);
});

test('the verb "do" is not the number two', () => {
  const r = P.parse('likh do Mishra ji ka paanch sau', NOW);
  assert.equal(r.amount, 500);
  assert.equal(r.name, 'Mishra ji');
});

test('add intent with name and weekday', () => {
  const r = P.parse('Mishra ji ka dedh sau likh lo, Shanivaar tak dega', NOW);
  assert.equal(r.intent, 'add');
  assert.equal(r.name, 'Mishra ji');
  assert.equal(r.amount, 150);
  assert.equal(r.due, '2026-12-05');
});

test('credit phrase with ne', () => {
  const r = P.parse('Sharma ji ne do hazaar udhaar liya', NOW);
  assert.equal(r.intent, 'add');
  assert.equal(r.name, 'Sharma ji');
  assert.equal(r.amount, 2000);
});

test('payment received', () => {
  const r = P.parse('Mishra ji ne sau rupaye diye', NOW);
  assert.equal(r.intent, 'pay');
  assert.equal(r.name, 'Mishra ji');
  assert.equal(r.amount, 100);
});

test('balance question', () => {
  for (const text of ['Mishra ji ka kitna baaki hai?', 'Kitna baaki hai Mishra ji ka', 'मिश्रा जी का कितना बाकी है']) {
    const r = P.parse(text, NOW);
    assert.equal(r.intent, 'balance', text);
    assert.ok(r.name.toLowerCase().includes('mishra') || r.name.includes('मिश्रा'), text + ' -> ' + r.name);
  }
});

test('due dates', () => {
  assert.equal(P.parse('Raju ka sau likh lo kal tak', NOW).due, '2026-11-29');
  assert.equal(P.parse('Raju ka sau likh lo parso tak', NOW).due, '2026-11-30');
  assert.equal(P.parse('Raju ka sau likh lo paanch din mein dega', NOW).due, '2026-12-03');
  assert.equal(P.parse('Raju ka sau likh lo Somvar tak', NOW).due, '2026-11-30');
  assert.equal(P.parse('Raju ka sau likh lo mahine ke end tak', NOW).due, '2026-11-30');
  assert.equal(P.parse('Raju ka sau likh lo', NOW).due, null);
});

test('unknown sentences are not guessed', () => {
  assert.equal(P.parse('namaste', NOW).intent, 'unknown');
  assert.equal(P.parse('', NOW).intent, 'unknown');
});

test('yes and no in Hindi and English', () => {
  assert.equal(P.isYes('haan theek hai'), true);
  assert.equal(P.isYes('हाँ'), true);
  assert.equal(P.isNo('nahi, do sau'), true);
  assert.equal(P.isYes('nahi theek nahi'), false);
});

test('speaking numbers in Hindi', () => {
  assert.equal(P.hindiNumber(150), 'एक सौ पचास');
  assert.equal(P.hindiNumber(2250), 'दो हज़ार दो सौ पचास');
  assert.equal(P.hindiNumber(25), 'पच्चीस');
});

test('name matching helpers', () => {
  assert.equal(P.baseName('Mishra ji'), 'mishra');
  assert.ok(P.editDistance(P.baseName('Mishra ji'), P.baseName('Mishraa')) <= 1);
});
