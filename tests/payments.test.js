import {
  accountFor,
  addPayment,
  suggestedDueDate,
  buildRegister,
  generateReminder,
  isValidDate,
  localDay,
  paymentPreview,
  validateRecord,
} from '../js/payments.js';
import { createSampleData } from '../js/sampleData.js';

// Fix the test date so expectations do not change tomorrow or in another time zone.
const today = '2026-12-27';
function samples() {
  return createSampleData(new Date(2026, 11, 27, 0, 15));
}
function account(resident) {
  return accountFor(resident, 0, today);
}

function unpaidBill(room = 'QA-1', due = today) {
  return {
    unitType: 'Bed',
    room,
    name: '',
    billingMonth: '2026-12',
    rent: 8000,
    due,
    payments: [],
  };
}

export function paymentTests(test) {
  test('An unpaid resident owes the entire rent', (equal) => {
    const entry = account(samples()[1]);
    equal(entry.balance, 7500);
    equal(entry.paymentStatus, 'pending');
  });

  test('One full payment settles a previously unpaid bill exactly once', (equal) => {
    const bill = unpaidBill();
    const payment = { amount: '8000', method: 'UPI', date: today };
    equal(addPayment(bill, payment, today), '');
    equal(Boolean(addPayment(bill, payment, today)), true);
    equal(bill.payments.length, 1);
    equal(account(bill).paymentStatus, 'paid');
    equal(account(bill).balance, 0);
    const { totals } = buildRegister([bill], { today });
    equal(totals.collected, 8000);
    equal(totals.outstanding, 0);
    equal(totals.dueNow, 0);
    equal(totals.percent, 100);
  });

  test('Three instalments and a final payment update history and totals after each save', (equal) => {
    const bill = unpaidBill();
    // Amount, method, date, cumulative receipts and balance, calculated independently.
    const steps = [
      [3000, 'UPI', '2026-12-25', 3000, 5000],
      [2000, 'Cash', '2026-12-26', 5000, 3000],
      [1000, 'Bank transfer', today, 6000, 2000],
      [2000, 'Cash', today, 8000, 0],
    ];
    steps.forEach(([amount, method, date, received, balance], index) => {
      equal(addPayment(bill, { amount, method, date }, today), '');
      equal(bill.payments.length, index + 1);
      const entry = account(bill);
      equal(entry.received, received);
      equal(entry.balance, balance);
      equal(entry.paymentStatus, balance ? 'partial' : 'paid');
      const { totals } = buildRegister([bill], { today });
      equal(totals.collected, received);
      equal(totals.outstanding, balance);
      equal(totals.dueNow, balance);
    });
    steps.forEach(([amount, method, date], index) => {
      equal(bill.payments[index].amount, amount);
      equal(bill.payments[index].method, method);
      equal(bill.payments[index].date, date);
    });
  });

  test('A UPI payment followed by cash reduces the overdue balance', (equal) => {
    const resident = samples()[0];
    equal(account(resident).balance, 5000);
    equal(addPayment(resident, { amount: 2000, method: 'Cash', date: today }, today), '');
    const entry = account(resident);
    equal(entry.received, 5000);
    equal(entry.balance, 3000);
    equal(entry.paymentStatus, 'partial');
    equal(entry.deadline, 'late');
    const { totals } = buildRegister([resident], { today });
    equal(totals.balances.late, 3000);
    equal(totals.dueNow, 3000);
  });

  test('Full settlement removes the resident from follow-up and reminders', (equal) => {
    const resident = samples()[0];
    equal(addPayment(resident, { amount: 5000, method: 'Bank transfer', date: today }, today), '');
    const entry = account(resident);
    equal(entry.balance, 0);
    equal(entry.deadline, 'paid');
    equal(entry.paymentStatus, 'paid');
    equal(generateReminder(entry), '');
    equal(buildRegister([resident], { deadline: 'now', today }).visible.length, 0);
    equal(buildRegister([resident], { today }).totals.balances.late, 0);
  });

  test('Due today and upcoming balances can both be part paid', (equal) => {
    const residents = samples();
    equal(account(residents[2]).deadline, 'today');
    equal(account(residents[2]).paymentStatus, 'partial');
    equal(account(residents[4]).deadline, 'soon');
    equal(account(residents[4]).paymentStatus, 'partial');
  });

  test('An unpaid balance becomes overdue the day after its deadline', (equal) => {
    const resident = samples()[2];
    equal(accountFor(resident, 2, '2026-12-28').deadline, 'late');
  });

  test('Three identical rents fall due independently across New Year', (equal) => {
    const bills = [
      unpaidBill('A', '2026-12-31'),
      unpaidBill('B', '2027-01-01'),
      unpaidBill('C', '2027-01-02'),
    ];
    const onDate = (date, deadline) => buildRegister(bills, { today: date, deadline });
    const units = (deadline) =>
      onDate('2027-01-01', deadline)
        .visible.map((a) => a.record.room)
        .join(',');
    equal(units('late'), 'A');
    equal(units('today'), 'B');
    equal(units('soon'), 'C');
    equal(units('now'), 'A,B');
    equal(onDate('2026-12-31').totals.dueNow, 8000);
    equal(onDate('2027-01-01').totals.dueNow, 16000);
    equal(onDate('2027-01-02').totals.dueNow, 24000);
    equal(onDate('2027-01-02').totals.balances.late, 16000);
  });

  test('A payment preview accepts exact settlement and smaller instalments', (equal) => {
    equal(paymentPreview('5000', 5000).remaining, 0);
    equal(paymentPreview('2000', 5000).remaining, 3000);
  });

  test('Zero, negatives, decimals, non-numeric values and overpayments are rejected', (equal) => {
    for (const input of ['0', '-25', '1.5', '', '1e3', '₹500', '5001']) {
      equal(paymentPreview(input, 5000), null);
    }
  });

  test('A previously valid preview cannot overpay a changed balance by even ₹1', (equal) => {
    const bill = unpaidBill();
    const payment = { amount: 2001, method: 'Cash', date: today };
    equal(paymentPreview(payment.amount, bill.rent).remaining, 5999);
    equal(addPayment(bill, { ...payment, amount: 6000 }, today), '');
    const before = JSON.stringify(bill);
    equal(Boolean(addPayment(bill, payment, today)), true);
    equal(JSON.stringify(bill), before);
    equal(account(bill).balance, 2000);
    equal(addPayment(bill, { ...payment, amount: 2000 }, today), '');
    equal(account(bill).balance, 0);
  });

  test('Dashboard totals cover all residents and count each payment once', (equal) => {
    const { totals, counts } = buildRegister(samples(), { today });
    equal(totals.rent, 64000);
    equal(totals.collected, 38000);
    equal(totals.outstanding, 26000);
    equal(totals.dueNow, 16000);
    equal(totals.percent, 59);
    equal(counts.all, 8);
    equal(counts.pending, 2);
    equal(counts.paid, 3);
  });

  test('Part-paid subtotals separate overdue, due today and upcoming amounts', (equal) => {
    const { subtotal, counts } = buildRegister(samples(), { payment: 'partial', today });
    equal(counts.partial, 3);
    equal(subtotal.outstanding, 11500);
    equal(subtotal.balances.late, 5000);
    equal(subtotal.balances.today, 3500);
    equal(subtotal.balances.soon, 3000);
  });

  test('Room search preserves the resident ID and the unfiltered totals', (equal) => {
    const result = buildRegister(samples(), { payment: 'partial', search: 'ROOM 201', today });
    equal(result.visible.length, 1);
    equal(result.visible[0].id, 4);
    equal(result.subtotal.outstanding, 3000);
    equal(result.totals.outstanding, 26000);
  });

  test('Empty registers and nearly paid balances have sensible progress', (equal) => {
    equal(buildRegister([]).totals.percent, 0);
    const resident = samples()[0];
    const payment = { amount: 4999, date: today, method: 'Cash' };
    equal(addPayment(resident, payment, today), '');
    equal(buildRegister([resident], { today }).totals.percent, 99);
    equal(addPayment(resident, { ...payment, amount: 1 }, today), '');
    equal(buildRegister([resident], { today }).totals.percent, 100);
  });

  test('Reminders use the remaining balance and the correct date wording', (equal) => {
    const residents = samples();
    const reminder = (index) => generateReminder(account(residents[index]));
    equal(reminder(0).includes('₹5,000 was due on'), true);
    equal(reminder(0).includes('December 2026 rent for Room 101'), true);
    equal(reminder(2).includes('is due today'), true);
    equal(reminder(4).includes('is due on'), true);
  });

  test('Editing rent cannot invalidate payments or duplicate an existing monthly bill', (equal) => {
    const residents = samples();
    const first = residents[0];
    equal(validateRecord(first, residents, 0), '');
    equal(Boolean(validateRecord({ ...first, rent: '2999' }, residents, 0)), true);
    equal(Boolean(validateRecord({ ...first, name: first.name.toUpperCase() }, residents)), true);
    equal(validateRecord({ ...first, room: '101B' }, residents), '');
  });

  test('Local dates handle leap days and the new year', (equal) => {
    equal(localDay(1, new Date(2024, 1, 28, 0, 15)), '2024-02-29');
    equal(localDay(1, new Date(2026, 11, 31, 23, 45)), '2027-01-01');
    equal(isValidDate('2025-02-29'), false);
  });

  test('Expected and collected rent are scoped to the billing month, even for a later deadline', (equal) => {
    const result = buildRegister(samples(), { today, month: '2026-12' });
    equal(result.totals.rent, 48500);
    equal(result.totals.collected, 22500);
    equal(result.totals.outstanding, 26000);
    equal(result.visible.length, 6);
    equal(
      result.visible.some(({ record }) => record.due === '2027-01-02'),
      true
    );
    equal(buildRegister(samples(), { today, month: '2026-11' }).totals.outstanding, 0);
  });

  test('The same bed may have separate monthly bills without sharing a payment', (equal) => {
    const first = samples()[1];
    const next = { ...first, billingMonth: '2027-01', due: '2027-01-10', name: '', payments: [] };
    equal(validateRecord(next, [first]), '');
    equal(Boolean(validateRecord({ ...first, name: 'Another', room: '203-a' }, [first])), true);
    equal(addPayment(first, { amount: 500, date: today, method: 'Cash' }, today), '');
    equal(account(next).balance, 7500);
    equal(account(first).balance, 7000);
    equal(generateReminder(account(next)).includes('January 2027 rent for Bed 203-A'), true);
  });

  test('Overdue and partial filters work together and include only unsettled bills', (equal) => {
    const bills = samples();
    const result = buildRegister(bills, { today, deadline: 'late', payment: 'partial' });
    equal(result.visible.length, 1);
    equal(result.visible[0].id, 0);
    equal(result.subtotal.outstanding, 5000);
    equal(result.counts.pending, 1);
    equal(buildRegister(bills, { today, deadline: 'now' }).visible.length, 3);
    equal(buildRegister(bills, { today, deadline: 'soon' }).visible.length, 2);
    equal(buildRegister(bills, { today, deadline: 'today' }).visible.length, 1);
  });

  test('Payment submission rejects invalid amounts, dates and methods without mutating history', (equal) => {
    const bill = samples()[0];
    const before = JSON.stringify(bill);
    const payment = { amount: 500, date: today, method: 'Cash' };
    for (const bad of [
      { amount: 0 },
      { amount: -1 },
      { amount: 5001 },
      { amount: 100.25 },
      { amount: '' },
      { amount: '   ' },
      { amount: 'abc' },
      { amount: '1e3' },
      { amount: '₹500' },
      { amount: '1,000' },
      { date: '2026-12-28' },
      { date: '2026-02-30' },
      { method: 'Unknown' },
    ]) {
      equal(Boolean(addPayment(bill, { ...payment, ...bad }, today)), true);
      equal(JSON.stringify(bill), before);
      equal(buildRegister([bill], { today }).totals.outstanding, 5000);
    }
    equal(addPayment(bill, { ...payment, amount: 5000 }, today), '');
    equal(Boolean(addPayment(bill, payment, today)), true);
    equal(account(bill).balance, 0);
  });

  test('The billing month and unit are required, while a resident name is optional', (equal) => {
    const entry = { ...samples()[0], name: '' };
    equal(validateRecord(entry, []), '');
    for (const bad of [
      { room: ' ' },
      { billingMonth: '2026-13' },
      { billingMonth: '' },
      { unitType: 'Unknown' },
      { rent: '0' },
      { due: '2026-04-31' },
    ]) {
      equal(Boolean(validateRecord({ ...entry, ...bad }, [])), true);
    }
  });

  test('Suggested deadlines clamp the 31st to the last day of February', (equal) => {
    equal(suggestedDueDate('2024-02', '2024-01-31'), '2024-02-29');
    equal(suggestedDueDate('2026-02', '2026-01-31'), '2026-02-28');
  });

  test('One billing month can have multiple distinct beds in a shared room', (equal) => {
    const [first, second] = [samples()[1], samples()[3]];
    equal(validateRecord(second, [first]), '');
    const match = buildRegister([first, second], { today, search: 'BED 203-b' });
    equal(match.visible.length, 1);
    equal(match.visible[0].id, 1);
  });
}
