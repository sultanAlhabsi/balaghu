import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatArabicHour,
  formatNextTriggerLabel,
  formatPublishedDateLabel,
  stepHourSafe,
  toArabicDigits,
} from '../src/mobile/utils/arabicFormat.js';

test('formats Arabic numerals and 12-hour labels accurately', () => {
  assert.equal(toArabicDigits(1234), '١٢٣٤');
  assert.equal(formatArabicHour(0), '١٢:٠٠ ص');
  assert.equal(formatArabicHour(8), '٨:٠٠ ص');
  assert.equal(formatArabicHour(12), '١٢:٠٠ م');
  assert.equal(formatArabicHour(22), '١٠:٠٠ م');
});

test('stepHourSafe wraps across 24 hours and skips blocked collision hour', () => {
  assert.equal(stepHourSafe(23, 1, 8), 0);
  assert.equal(stepHourSafe(0, -1, 8), 23);
  assert.equal(stepHourSafe(7, 1, 8), 9);
  assert.equal(stepHourSafe(9, -1, 8), 7);
});

test('formats relative trigger label for today, tomorrow, and published timestamp', () => {
  const nowMs = new Date(2026, 11, 10, 14, 0, 0, 0).getTime();
  const todayTarget = new Date(2026, 11, 10, 18, 30, 0, 0).getTime();
  const tomorrowTarget = new Date(2026, 11, 11, 8, 0, 0, 0).getTime();

  assert.equal(formatNextTriggerLabel(todayTarget, nowMs), 'اليوم الساعة ٦:٣٠ م');
  assert.equal(formatNextTriggerLabel(tomorrowTarget, nowMs), 'غدًا الساعة ٨:٠٠ ص');
  assert.ok(formatPublishedDateLabel(new Date(2026, 11, 10, 18, 5, 0, 0).toISOString()).includes('١٠/١٢/٢٠٢٦'));
});
