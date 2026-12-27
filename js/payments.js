// Amounts are whole rupees. All dates are local calendar dates in YYYY-MM-DD form.
export const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank transfer'];
export const UNIT_TYPES = ['Room', 'Bed'];
export const money = (amount) => '₹' + amount.toLocaleString('en-IN');

export function localDay(offset = 0, now = new Date()) {
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  return date.toISOString().slice(0, 10);
}

export function isValidDate(iso) {
  if (typeof iso !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso;
}

export function isValidMonth(month) {
  return typeof month === 'string' && isValidDate(month + '-01');
}

export function displayDate(iso, full = false) {
  const date = new Date(iso + 'T12:00:00');
  const options = { day: 'numeric', month: 'short' };
  if (full || date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
  return date.toLocaleDateString('en-GB', options);
}

export function displayMonth(month, short = false) {
  return new Date(month + '-01T12:00:00').toLocaleDateString('en-GB', {
    month: short ? 'short' : 'long',
    year: 'numeric',
  });
}

// Suggest a matching day when adding a bill. The manager may set a different deadline.
export function suggestedDueDate(month, today = localDay()) {
  if (!isValidMonth(month)) return today;
  const [year, number] = month.split('-').map(Number);
  const last = new Date(year, number, 0).getDate();
  const day = Math.min(last, Number(today.slice(-2)));
  return month + '-' + String(day).padStart(2, '0');
}

export function unitLabel(record) {
  return `${record.unitType} ${record.room}`;
}

function isValidAmount(value, max) {
  const amount = Number(value);
  return /^\d+$/.test(String(value)) && Number.isSafeInteger(amount) && amount > 0 && amount <= max;
}

export function totalPaid(payments) {
  return payments.reduce((sum, payment) => sum + payment.amount, 0);
}

// The id is the source array index, assigned before filtering and sorting.
export function accountFor(record, id, today = localDay()) {
  const received = totalPaid(record.payments);
  const balance = record.rent - received;
  const paymentStatus = balance === 0 ? 'paid' : received > 0 ? 'partial' : 'pending';
  let deadline = 'soon';
  if (balance === 0) deadline = 'paid';
  else if (record.due < today) deadline = 'late';
  else if (record.due === today) deadline = 'today';
  return { id, record, received, balance, deadline, paymentStatus };
}

export function paymentPreview(value, balance) {
  if (!isValidAmount(value, balance)) return null;
  const amount = Number(value);
  return { amount, remaining: balance - amount };
}

// Recheck the live balance on submission, even when the form preview was valid.
export function addPayment(record, payment, today = localDay()) {
  const balance = record.rent - totalPaid(record.payments);
  const result = paymentPreview(payment.amount, balance);
  if (!result) return 'Enter a positive whole amount within the remaining balance.';
  if (!isValidDate(payment.date) || payment.date > today)
    return 'Choose today or an earlier payment date.';
  if (!PAYMENT_METHODS.includes(payment.method)) return 'Select a payment method.';
  record.payments.push({ amount: result.amount, date: payment.date, method: payment.method });
  return '';
}

export function validateRecord(fields, records, id) {
  const { unitType, room, rent, due, billingMonth } = fields;
  if (!UNIT_TYPES.includes(unitType) || !room.trim()) return 'Enter a room or bed number.';
  if (!isValidMonth(billingMonth)) return 'Choose a billing month.';
  if (!isValidAmount(rent, 9999999)) return 'Enter rent in whole rupees between ₹1 and ₹99,99,999.';
  if (!isValidDate(due)) return 'Enter a valid due date.';
  if (id !== undefined && Number(rent) < totalPaid(records[id].payments)) {
    return 'Rent cannot be less than the payments already recorded.';
  }
  const sameUnit = (record) =>
    record.unitType === unitType &&
    record.billingMonth === billingMonth &&
    record.room.trim().toLowerCase() === room.trim().toLowerCase();
  // Older versions allowed multiple named residents in one room. Keep those editable.
  if (id !== undefined && sameUnit(records[id])) return '';
  if (records.some(sameUnit))
    return 'This unit already has a rent record for that month. For shared rooms, use a unique bed number.';
  return '';
}

export function calculateTotals(accounts) {
  let rent = 0;
  let collected = 0;
  const balances = { late: 0, today: 0, soon: 0 };
  for (const account of accounts) {
    rent += account.record.rent;
    collected += account.received;
    if (account.balance > 0) balances[account.deadline] += account.balance;
  }
  // Keep the progress indicator below 100% while any balance remains.
  const rounded = rent ? Math.round((100 * collected) / rent) : 0;
  return {
    rent,
    collected,
    balances,
    outstanding: rent - collected,
    dueNow: balances.late + balances.today,
    percent: collected < rent ? Math.min(99, rounded) : rounded,
  };
}

export function buildRegister(
  records,
  { payment = 'all', deadline = 'all', month = '', search = '', today = localDay() } = {}
) {
  const months = [...new Set(records.map((record) => record.billingMonth))].sort().reverse();
  const accounts = records
    .map((record, id) => accountFor(record, id, today))
    .filter(({ record }) => !month || record.billingMonth === month);
  const query = search.trim().toLowerCase();
  const matches = accounts.filter((account) => {
    const { record } = account;
    const matchesDue =
      deadline === 'all' ||
      account.deadline === deadline ||
      (deadline === 'now' && ['today', 'late'].includes(account.deadline));
    const text = `${record.name} ${unitLabel(record)} ${record.billingMonth} ${displayMonth(record.billingMonth)}`;
    return matchesDue && text.toLowerCase().includes(query);
  });
  const counts = { all: matches.length, pending: 0, partial: 0, paid: 0 };
  for (const account of matches) counts[account.paymentStatus]++;
  const visible = matches.filter(
    (account) => payment === 'all' || account.paymentStatus === payment
  );
  visible.sort(
    (a, b) =>
      Number(a.balance === 0) - Number(b.balance === 0) || a.record.due.localeCompare(b.record.due)
  );
  return {
    today,
    months,
    month,
    payment,
    deadline,
    counts,
    visible,
    recordCount: accounts.length,
    totals: calculateTotals(accounts),
    subtotal: payment !== 'all' || deadline !== 'all' || query ? calculateTotals(visible) : null,
  };
}

export function generateReminder({ record, received, balance, deadline }) {
  if (balance === 0) return '';
  const due = displayDate(record.due, true);
  const when = { late: 'was due on ' + due, today: 'is due today', soon: 'is due on ' + due };
  const greeting = record.name ? `Hi ${record.name},` : 'Hello,';
  const paid = received ? ` We’ve recorded ${money(received)} of ${money(record.rent)}.` : '';
  return `${greeting} a quick reminder about ${displayMonth(record.billingMonth)} rent for ${unitLabel(record)}.${paid} The balance of ${money(balance)} ${when[deadline]}. Please let me know if you’ve already paid. Thank you!`;
}
