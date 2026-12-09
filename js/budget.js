
/** budget.js — BAON budget calculations */

/* ---------- categories (FR-02) ---------- */
export const CATEGORIES = [
  { id: 'food', label: 'Food', emoji: '🍚' },
  { id: 'transpo', label: 'Transpo', emoji: '🛺' },
  { id: 'school', label: 'School', emoji: '📚' },
  { id: 'load', label: 'Load/Data', emoji: '📶' },
  { id: 'fun', label: 'Gimik', emoji: '🎮' },
  { id: 'others', label: 'Others', emoji: '🧾' },
];

/* ---------- helpers ---------- */

/** Format an amount as Philippine pesos. */
export const peso = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount) || 0);

/** Convert a date to YYYY-MM-DD. */
export const toISODate = (date) => {
  const d = new Date(date);
  const offset = d.getTimezoneOffset();
  d.setMinutes(d.getMinutes() - offset);
  return d.toISOString().slice(0, 10);
};

/** Convert YYYY-MM-DD to a local Date. */
export const fromISODate = (value) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/* ---------- validation (FR-02) ---------- */

export function validateExpense(e) {
  const errors = [];
  const amount = Number(e.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    errors.push('Amount must be greater than 0.');
  }

  if (amount > 1000000) {
    errors.push('Amount cannot exceed ₱1,000,000.');
  }

  if (!CATEGORIES.some((c) => c.id === e.category)) {
    errors.push('Please select a valid category.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) {
    errors.push('Please enter a valid date.');
  }

  return errors;
}

/* ---------- budget summary (FR-03) ---------- */

/** Number of days in each budget period. */
export const PERIOD_DAYS = {
  daily: 1,
  weekly: 7,
  monthly: 30,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const round2 = (n) => Math.round(n * 100) / 100;
const startOfDay = (d) => fromISODate(toISODate(d));
const daysBetween = (a, b) => Math.round((b - a) / DAY_MS);

/** Current budget window: start inclusive, end exclusive. */
export function currentWindow(budget, today = new Date()) {
  const len = PERIOD_DAYS[budget.period] ?? 7;
  const first = fromISODate(budget.startDate);
  const elapsed = daysBetween(first, startOfDay(today));
  const n = elapsed < 0 ? 0 : Math.floor(elapsed / len);
  const start = new Date(first.getTime() + n * len * DAY_MS);
  const end = new Date(start.getTime() + len * DAY_MS);

  return { start, end };
}

/** Summarize spending for the current budget window. */
export function summarize(budget, expenses, today = new Date()) {
  const { start, end } = currentWindow(budget, today);

  const inWindow = expenses.filter((e) => {
    const d = fromISODate(e.date);
    return d >= start && d < end;
  });

  const total = (list) =>
    round2(list.reduce((sum, e) => sum + Number(e.amount), 0));

  const spent = total(inWindow);
  const remaining = round2(budget.amount - spent);
  const daysLeft = Math.max(1, daysBetween(startOfDay(today), end));
  const safePerDay = remaining > 0
    ? round2(remaining / daysLeft)
    : 0;

  const percentUsed = budget.amount > 0
    ? Math.min(100, Math.round((spent / budget.amount) * 100))
    : 0;

  let status = 'ok';

  if (spent > budget.amount) {
    status = 'over';
  } else if (percentUsed >= 80) {
    status = 'warning';
  }

  const byCategory = CATEGORIES
    .map((c) => {
      const mine = inWindow.filter((e) => e.category === c.id);
      return { ...c, total: total(mine) };
    })
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);

  return {
    spent,
    remaining,
    daysLeft,
    safePerDay,
    percentUsed,
    status,
    byCategory,
    count: inWindow.length,
  };
}
