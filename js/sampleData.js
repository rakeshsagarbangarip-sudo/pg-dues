import { localDay } from './payments.js';

// Entirely fictional. A reset anchors deadlines to the current local day.
export function createSampleData(now = new Date()) {
  const day = (offset) => localDay(offset, now);
  const current = day(0).slice(0, 7);
  const previous = localDay(0, new Date(now.getFullYear(), now.getMonth(), 0)).slice(0, 7);
  const records = [
    // Name, unit type, identifier, rent, due date, amount received, method
    ['Ananya Rao', 'Room', '101', 8000, day(-3), 3000, 'UPI'],
    ['Arjun Nair', 'Bed', '203-A', 7500, day(-1), 0],
    ['Meera Shah', 'Room', '102', 8500, day(0), 5000, 'Bank transfer'],
    ['Kabir Roy', 'Bed', '203-B', 7000, day(3), 0],
    ['Diya Menon', 'Room', '201', 9000, day(6), 6000, 'Cash'],
    ['Nikhil Das', 'Room', '103', 8000, previous + '-10', 8000, 'UPI', previous],
    ['Sara Ali', 'Bed', '202-A', 7500, previous + '-15', 7500, 'Cash', previous],
    ['Vihaan Sen', 'Room', '104', 8500, day(-2), 8500, 'Bank transfer'],
  ];
  return records.map(
    ([name, unitType, room, rent, due, amount, method, billingMonth = current]) => ({
      name,
      unitType,
      room,
      rent,
      due,
      billingMonth,
      payments: amount ? [{ amount, method, date: due < day(0) ? due : day(-1) }] : [],
    })
  );
}
