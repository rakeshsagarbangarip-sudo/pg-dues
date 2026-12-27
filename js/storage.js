import { isValidDate, isValidMonth, PAYMENT_METHODS, UNIT_TYPES, totalPaid } from './payments.js';

// Read existing demo records without discarding their payment histories.
const KEY = 'pg-dues.demo.v1';

function validRecord(record) {
  return (
    typeof record?.name === 'string' &&
    (record.unitType === undefined || UNIT_TYPES.includes(record.unitType)) &&
    (record.billingMonth === undefined || isValidMonth(record.billingMonth)) &&
    typeof record.room === 'string' &&
    record.room.trim() &&
    Number.isSafeInteger(record.rent) &&
    record.rent > 0 &&
    isValidDate(record.due) &&
    Array.isArray(record.payments) &&
    record.payments.every(
      (payment) =>
        Number.isSafeInteger(payment?.amount) &&
        payment.amount > 0 &&
        PAYMENT_METHODS.includes(payment.method) &&
        isValidDate(payment.date)
    ) &&
    totalPaid(record.payments) <= record.rent
  );
}

// The caller handles blocked storage, invalid records and quota failures.
// Only a missing key returns null. An intentionally empty list is valid data.
export function loadResidents(storage = window.localStorage) {
  const raw = storage.getItem(KEY);
  if (raw === null) return null;
  const residents = JSON.parse(raw);
  if (!Array.isArray(residents) || !residents.every(validRecord)) {
    throw new Error('Invalid PG Dues records.');
  }
  // Earlier versions did not distinguish beds or store billing months.
  return residents.map((record) => ({
    ...record,
    unitType: record.unitType ?? 'Room',
    billingMonth: record.billingMonth ?? record.due.slice(0, 7),
  }));
}

export function saveResidents(residents, storage = window.localStorage) {
  storage.setItem(KEY, JSON.stringify(residents));
}

export function clearResidents(storage = window.localStorage) {
  storage.removeItem(KEY);
}
