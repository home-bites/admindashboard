/**
 * Subscription Calendar Engine for Admin Dashboard
 * Exact date enumeration and entitlement calculation in Asia/Kolkata timezone.
 */

export const WEEKDAY_MAP = {
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
  sun: 7, sunday: 7,
};

export function parseAvailableDays(input) {
  if (Array.isArray(input)) {
    const days = new Set();
    for (const item of input) {
      if (typeof item === 'number' && item >= 1 && item <= 7) {
        days.add(item);
      } else if (typeof item === 'string') {
        const cleaned = item.trim().toLowerCase();
        if (WEEKDAY_MAP[cleaned]) {
          days.add(WEEKDAY_MAP[cleaned]);
        }
      }
    }
    if (days.size > 0) return days;
  }

  const str = String(input || '').toLowerCase().trim();
  if (!str) return new Set([1, 2, 3, 4, 5, 6, 7]);

  if (str.includes('mon-fri') || str.includes('monday to friday') || str.includes('5 day') || str.includes('weekdays')) {
    return new Set([1, 2, 3, 4, 5]);
  }
  if (str.includes('mon-sat') || str.includes('monday to saturday') || str.includes('6 day')) {
    return new Set([1, 2, 3, 4, 5, 6]);
  }
  if (str.includes('mon-sun') || str.includes('monday to sunday') || str.includes('7 day') || str.includes('everyday') || str.includes('daily')) {
    return new Set([1, 2, 3, 4, 5, 6, 7]);
  }

  const tokens = str.split(/[,\s/&+-]+/).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const found = new Set();
  for (const token of tokens) {
    if (WEEKDAY_MAP[token]) {
      found.add(WEEKDAY_MAP[token]);
    }
  }

  return found.size > 0 ? found : new Set([1, 2, 3, 4, 5, 6, 7]);
}

export function enumerateDeliveryDates({ startDate, durationDays = 7, availableDays, slots = ['breakfast', 'lunch', 'dinner'] }) {
  const d = startDate ? new Date(startDate) : new Date();
  const allowed = parseAvailableDays(availableDays);
  const eligibleDates = [];

  for (let i = 0; i < durationDays; i++) {
    const cur = new Date(d.getTime() + i * 24 * 60 * 60 * 1000);
    // JS getDay(): 0=Sun, 1=Mon ... 6=Sat -> ISO: Mon=1..Sun=7
    const day = cur.getDay();
    const isoDay = day === 0 ? 7 : day;
    if (allowed.has(isoDay)) {
      eligibleDates.push(cur.toISOString().split('T')[0]);
    }
  }

  const deliveryDaysCount = eligibleDates.length;
  const mealsPerDay = Array.isArray(slots) && slots.length > 0 ? slots.length : 3;
  const totalEntitlements = deliveryDaysCount * mealsPerDay;

  return {
    eligibleDates,
    deliveryDaysCount,
    totalEntitlements,
    mealsPerDay,
  };
}
