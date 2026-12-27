import {
  accountFor,
  addPayment,
  buildRegister,
  displayDate,
  generateReminder,
  localDay,
  money,
  validateRecord,
} from './payments.js';
import { createSampleData } from './sampleData.js';
import { loadResidents, saveResidents } from './storage.js';
import * as ui from './ui.js';

let records;
const filters = { month: '', payment: 'all', deadline: 'all', search: '' };
let renderedDay;
let canSave = true;

function persist() {
  if (!canSave) return;
  try {
    saveResidents(records);
    ui.setStorageWarning();
  } catch {
    ui.setStorageWarning('Storage unavailable. Changes last only while this tab is open.');
  }
}

function initialiseRecords() {
  try {
    records = loadResidents();
  } catch {
    // Avoid overwriting unreadable records with a new demo on the next edit.
    canSave = false;
    records = createSampleData();
    ui.setStorageWarning(
      'Storage unavailable or unreadable. Changes last only while this tab is open.'
    );
    return;
  }
  if (records === null) {
    records = createSampleData();
    persist();
  }
}

function render() {
  renderedDay = localDay();
  ui.renderRegister(buildRegister(records, { ...filters, today: renderedDay }));
}

function clearFilters() {
  Object.assign(filters, { payment: 'all', deadline: 'all', search: '' });
  ui.clearSearch();
}

function finishEdit(message, showAll = false) {
  persist();
  if (showAll) clearFilters();
  ui.closeModal();
  render();
  ui.toast(message);
}

function editRecord(id) {
  const adding = id === undefined;
  ui.showRecordForm(records[id], filters.month, (fields) => {
    const error = validateRecord(fields, records, id);
    if (error) return error;
    const details = { ...fields, rent: Number(fields.rent) };
    if (adding) records.push({ ...details, payments: [] });
    else Object.assign(records[id], details);
    if (filters.month) filters.month = fields.billingMonth;
    finishEdit(adding ? 'Rent record added.' : 'Details updated.', true);
  });
}

function recordPayment(id) {
  const record = records[id];
  ui.showPaymentForm(accountFor(record, id), (payment) => {
    const error = addPayment(record, payment);
    if (error) return error;
    const { balance } = accountFor(record, id);
    const message = balance === 0 ? 'Paid in full.' : money(balance) + ' remaining.';
    finishEdit(`${money(payment.amount)} recorded. ${message}`);
  });
}

function undoPayment(id) {
  const record = records[id];
  const payment = record.payments.at(-1);
  ui.confirmAction(
    'Undo last entry?',
    `Remove the ${money(payment.amount)} ${payment.method} entry for ${record.name || record.unitType + ' ' + record.room} dated ${displayDate(payment.date, true)}? This only changes the register.`,
    'Undo entry',
    () => {
      record.payments.pop();
      finishEdit(`Entry removed. Balance is ${money(accountFor(record, id).balance)}.`, true);
    }
  );
}

function resetDemo() {
  ui.confirmAction(
    'Reset demo?',
    'Replace all rent records and payments for every billing month in this browser with fictional sample data?',
    'Reset demo',
    () => {
      canSave = true;
      filters.month = '';
      records = createSampleData();
      finishEdit('Demo restored.', true);
    }
  );
}

const actions = {
  add: () => editRecord(),
  edit: editRecord,
  pay: recordPayment,
  undo: undoPayment,
  history: (id) => ui.showHistory(accountFor(records[id], id)),
  remind(id) {
    const account = accountFor(records[id], id);
    if (account.balance > 0) ui.showReminder(account, generateReminder(account));
  },
  clear() {
    filters.month = '';
    clearFilters();
    render();
  },
  reset: resetDemo,
  guide: ui.showGuide,
  close: ui.closeModal,
};

function refreshDate() {
  if (renderedDay !== localDay()) render();
}

initialiseRecords();
ui.bindControls(actions, (field, value) => {
  if (field === 'month') clearFilters();
  filters[field] = value;
  render();
});
render();
window.addEventListener('focus', refreshDate);
setInterval(refreshDate, 60000);
