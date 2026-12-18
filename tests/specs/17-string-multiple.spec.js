// Table length rounds to whole strings (default), half strings, or off.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const body = src.match(/function effTk[\s\S]*?return Math\.max\(st,Math\.round\(tk\/st\)\*st\)\}/)[0];
const make = (mode, n) => new Function('strMultMode', 'strSize', 'curPanel', 'curInv', body + 'return effTk;')(() => mode, () => ({ ok: true, n }), () => ({}), () => ({}));

test('whole string: 28 panels per string, 2 high -> 14 along', () => {
  const f = make('full', 28);
  expect(f({ tk: 14, n: 2, mode: 'fixed' })).toBe(14);
  expect(f({ tk: 12, n: 2, mode: 'fixed' })).toBe(14);
  expect(f({ tk: 0, n: 2, mode: 'fixed' })).toBe(0);
  expect(f({ tk: 14, n: 2, mode: 'ew' })).toBe(14); // 2*2*14 = 56 = 2 strings
  expect(f({ tk: 10, n: 3, mode: 'fixed' })).toBe(28); // 3*28 = 84 = 3 strings
});
test('half string and off', () => {
  expect(make('half', 28)({ tk: 7, n: 2, mode: 'fixed' })).toBe(7);
  expect(make('half', 28)({ tk: 8, n: 2, mode: 'fixed' })).toBe(7);
  expect(make('off', 28)({ tk: 12, n: 2, mode: 'fixed' })).toBe(12);
});
