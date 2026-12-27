import { loadResidents, saveResidents, clearResidents } from '../js/storage.js';
import { addPayment, buildRegister } from '../js/payments.js';
import { createSampleData } from '../js/sampleData.js';

// A fresh store per test, with no access to the browser's live rent register.
function memoryStorage() {
  const records = new Map();
  return {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, String(value)),
    removeItem: (key) => records.delete(key),
  };
}

function rejects(operation) {
  try {
    operation();
    return false;
  } catch {
    return true;
  }
}

export function storageTests(test) {
  test('First use is distinct from an intentionally empty register', (equal) => {
    const storage = memoryStorage();
    equal(loadResidents(storage), null);
    saveResidents([], storage);
    equal(loadResidents(storage).length, 0);
  });

  test('Records saved by the original prototype still load', (equal) => {
    const storage = memoryStorage();
    const legacy = [
      {
        name: 'Demo',
        room: '101A',
        rent: 7500,
        due: '2026-12-15',
        payments: [{ amount: 1200, date: '2026-12-10', method: 'UPI' }],
      },
    ];
    storage.setItem('pg-dues.demo.v1', JSON.stringify(legacy));
    const [record] = loadResidents(storage);
    equal(record.payments[0].amount, 1200);
    equal(record.unitType, 'Room');
    equal(record.billingMonth, '2026-12');
    equal(storage.getItem('pg-dues.demo.v1'), JSON.stringify(legacy));
  });

  test('A round trip preserves both instalments, their methods and payment dates', (equal) => {
    const storage = memoryStorage();
    const today = '2026-12-27';
    const residents = createSampleData(new Date(2026, 11, 27));
    equal(addPayment(residents[0], { amount: 2000, method: 'Cash', date: today }, today), '');
    saveResidents(residents, storage);
    const saved = loadResidents(storage);
    equal(JSON.stringify(saved), JSON.stringify(residents));
    residents[0].payments.pop();
    equal(loadResidents(storage)[0].payments.length, 2);
  });

  test('Settling a reloaded overdue bill persists once and updates follow-up totals', (equal) => {
    const storage = memoryStorage();
    const today = '2026-12-27';
    saveResidents(createSampleData(new Date(2026, 11, 27)), storage);
    const records = loadResidents(storage);
    const payment = { amount: 5000, method: 'Bank transfer', date: today };
    equal(addPayment(records[0], payment, today), '');
    saveResidents(records, storage);
    const restored = loadResidents(storage);
    const { totals, visible } = buildRegister(restored, { today, deadline: 'late' });
    equal(restored[0].payments.length, 2);
    equal(totals.collected, 43000);
    equal(totals.outstanding, 21000);
    equal(totals.dueNow, 11000);
    equal(totals.balances.late, 7500);
    equal(visible.length, 1);
    equal(visible[0].record.room, '203-A');
  });

  test('Removing the register leaves other storage keys intact', (equal) => {
    const storage = memoryStorage();
    storage.setItem('unrelated', 'keep');
    saveResidents(createSampleData(), storage);
    clearResidents(storage);
    equal(loadResidents(storage), null);
    equal(storage.getItem('unrelated'), 'keep');
  });

  test('Corrupt JSON and malformed records are rejected without overwriting the data', (equal) => {
    const storage = memoryStorage();
    for (const invalid of ['{', 'null', '{}', '[null]', '[{"name":"Demo"}]']) {
      storage.setItem('pg-dues.demo.v1', invalid);
      equal(
        rejects(() => loadResidents(storage)),
        true
      );
      equal(storage.getItem('pg-dues.demo.v1'), invalid);
    }
  });

  test('A stored overpayment cannot create a negative balance', (equal) => {
    const storage = memoryStorage();
    const samples = createSampleData();
    samples[0].payments[0].amount = samples[0].rent + 1;
    storage.setItem('pg-dues.demo.v1', JSON.stringify(samples));
    equal(
      rejects(() => loadResidents(storage)),
      true
    );
  });

  test('Blocked reads and failed writes reach the application fallback', (equal) => {
    function unavailable() {
      throw new Error('Storage unavailable');
    }
    const blocked = { getItem: unavailable, setItem: unavailable };
    equal(
      rejects(() => loadResidents(blocked)),
      true
    );
    equal(
      rejects(() => saveResidents([], blocked)),
      true
    );
  });

  test('Each demo reset creates new records and independent payment lists', (equal) => {
    const original = createSampleData();
    original[0].payments.pop();
    const reset = createSampleData();
    equal(reset[0].payments.length, 1);
    equal(reset[0].payments[0].amount, 3000);
  });

  test('Billing month and bed identifiers survive storage without a resident name', (equal) => {
    const storage = memoryStorage();
    const record = {
      ...createSampleData()[1],
      name: '',
      billingMonth: '2026-07',
      due: '2026-08-03',
    };
    saveResidents([record], storage);
    const [restored] = loadResidents(storage);
    equal(restored.billingMonth, '2026-07');
    equal(restored.due, '2026-08-03');
    equal(restored.unitType, 'Bed');
    equal(restored.room, '203-A');
    equal(restored.name, '');
  });

  test('Malformed months cannot populate the billing month picker', (equal) => {
    const storage = memoryStorage();
    const record = { ...createSampleData()[1], billingMonth: '2026-00' };
    storage.setItem('pg-dues.demo.v1', JSON.stringify([record]));
    equal(
      rejects(() => loadResidents(storage)),
      true
    );
  });
}
