const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value) {
  return String(value).replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)]);
}

function padTwo(value) {
  return String(value).padStart(2, '0');
}

export function formatArabicTimeParts(hours, minutes = 0) {
  const period = hours >= 12 ? 'م' : 'ص';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${toArabicDigits(hour12)}:${toArabicDigits(padTwo(minutes))} ${period}`;
}

export function formatArabicHour(hour) {
  const normalized = ((Number(hour) % 24) + 24) % 24;
  return formatArabicTimeParts(normalized, 0);
}

export function stepHourSafe(currentHour, delta, blockedHour = null) {
  let next = (currentHour + delta + 24) % 24;
  if (blockedHour !== null && next === blockedHour) {
    next = (next + delta + 24) % 24;
  }
  return next;
}

export function formatNextTriggerLabel(timestampMs, nowMs = Date.now()) {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) {
    return null;
  }

  const target = new Date(timestampMs);
  const nowDate = new Date(nowMs);
  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
  const targetDayStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const dayDiff = Math.round((targetDayStart - todayStart) / (24 * 60 * 60 * 1000));

  const timeText = formatArabicTimeParts(target.getHours(), target.getMinutes());
  if (dayDiff === 0) {
    return `اليوم الساعة ${timeText}`;
  }
  if (dayDiff === 1) {
    return `غدًا الساعة ${timeText}`;
  }

  const dateText = `${toArabicDigits(target.getDate())}/${toArabicDigits(target.getMonth() + 1)}`;
  return `${dateText} الساعة ${timeText}`;
}

export function formatPublishedDateLabel(isoString) {
  if (!isoString) return null;
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) return null;

  const date = new Date(timestamp);
  const day = toArabicDigits(date.getDate());
  const month = toArabicDigits(date.getMonth() + 1);
  const year = toArabicDigits(date.getFullYear());
  const timeText = formatArabicTimeParts(date.getHours(), date.getMinutes());
  return `${day}/${month}/${year} • ${timeText}`;
}
