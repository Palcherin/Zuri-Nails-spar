export const kes = (n) => 'KES ' + Math.round(n).toLocaleString('en-US');

export function duration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}

// Alias used by Booking.jsx
export const dur = duration;

export function clock(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Exported under the names Booking.jsx imports
export const WD = WEEKDAYS;
export const MO = MONTHS;

// Dates are plain YYYY-MM-DD strings in salon time. Never pass them through new Date(local).
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return {
    weekday: WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
    day: d,
    month: MONTHS[m - 1],
  };
}

export function dayLabel(key) {
  const p = parseDay(key);
  return `${p.weekday} ${p.day} ${p.month}`;
}

/**
 * Next 14 calendar days (including today) for the day picker.
 * Each entry: { key: 'YYYY-MM-DD', d: Date (local midnight), closed: boolean }
 * Adjust the closed rule (currently Sunday) to match your salon hours.
 */
export const DAYS = (() => {
  const days = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);

  for (let i = 0; i < 14; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const key = `${y}-${m}-${day}`;

    // Change this condition if your closed days are different
    const closed = d.getDay() === 0; // Sunday

    days.push({ key, d, closed });
  }
  return days;
})();
