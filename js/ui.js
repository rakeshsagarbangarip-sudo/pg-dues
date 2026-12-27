import {
  displayMonth,
  unitLabel,
  suggestedDueDate,
  UNIT_TYPES,
  displayDate,
  localDay,
  money,
  PAYMENT_METHODS,
  paymentPreview,
} from './payments.js';

const $ = (id) => document.getElementById(id);
const modal = $('modal');
const labels = { late: 'Overdue', today: 'Due today', soon: 'Upcoming', paid: 'Paid' };
const tabs = { all: 'All', pending: 'Pending', partial: 'Partial', paid: 'Paid' };
let notification;

function icon(name) {
  return `<svg class="i" aria-hidden="true"><use href="./assets/icons/sprite.svg#${name}"/></svg>`;
}

function escapeHTML(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function identity({ record, id }, clickable = false) {
  const unit = unitLabel(record);
  const title = record.name || unit;
  const initials = title
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
  const month = displayMonth(record.billingMonth, true);
  const subtitle = record.name ? `${unit} · ${month}` : month;
  const description = escapeHTML(`${title}, ${subtitle}`);
  const tag = clickable ? 'button' : 'div';
  const attrs = clickable
    ? `data-do="history" title="Payment history for ${description}"
      aria-label="View details for ${description}"`
    : '';
  return `<${tag} class="identity" ${attrs}>
    <span class="avatar av${id % 5}">${escapeHTML(initials)}</span>
    <span><b>${escapeHTML(title)}</b><small>${escapeHTML(subtitle)}</small></span>
  </${tag}>`;
}

function badge({ deadline, paymentStatus }) {
  if (deadline === 'late') return '<span class="status late">Overdue</span>';
  return `<span class="status ${paymentStatus}">${tabs[paymentStatus]}</span>`;
}

function recordRow(account) {
  const { record, id, received, balance, deadline, paymentStatus } = account;
  const name = escapeHTML(record.name || unitLabel(record));
  const latePartial = paymentStatus === 'partial' && deadline === 'late';
  const due = deadline === 'today' ? 'today' : displayDate(record.due);
  const actions =
    balance > 0
      ? `
    <button data-do="pay" class="btn record" aria-label="Record payment for ${name}">
      ${icon('plus')}Record payment
    </button>
    <button data-do="remind" class="icon-btn" aria-label="Draft WhatsApp reminder for ${name}" title="Draft WhatsApp reminder">
      ${icon('chat')}<span class="hide-small">Remind</span>
    </button>`
      : `<button data-do="history" class="btn history">${icon('reset')}View history</button>`;
  return `<tr data-id="${id}">
    <td>${identity(account, true)}</td>
    <td class="due">${deadline === 'today' ? '<span class="desktop-only">Due </span>' : ''}${due}</td>
    <td class="num" data-label="Rent">${money(record.rent)}</td>
    <td class="num received" data-label="${latePartial ? 'Partial' : 'Received'}">${money(received)}${latePartial ? '<small class="partial">Partial</small>' : ''}</td>
    <td class="num balance" data-label="Balance">${money(balance)}</td>
    <td class="status-cell">${badge(account)}</td>
    <td><div class="actions">${actions}</div></td>
  </tr>`;
}

function subtotalText(count, totals) {
  if (!count || !totals) return '';
  const recordCount = count === 1 ? '1 record' : count + ' records';
  if (!totals.outstanding) return `<strong>${recordCount} · Paid in full</strong>`;
  const breakdown = Object.entries(totals.balances)
    .filter(([, amount]) => amount > 0)
    .map(([status, amount]) => `${money(amount)} ${labels[status].toLowerCase()}`);
  if (breakdown.length === 1) return `<strong>${recordCount} · ${breakdown[0]}</strong>`;
  return (
    `<strong>${recordCount} · ${money(totals.outstanding)} outstanding</strong>` +
    breakdown.map((text) => `<span>${text}</span>`).join('')
  );
}

export function renderRegister({
  today,
  totals,
  month,
  months,
  payment,
  deadline,
  counts,
  visible,
  subtotal,
  recordCount,
}) {
  $('toast').textContent = '';
  $('date').dateTime = today;
  $('date').textContent = new Date(today + 'T12:00:00').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  $('outstanding').textContent = money(totals.outstanding);
  $('due-now').textContent = totals.dueNow
    ? `${money(totals.dueNow)} due now`
    : 'Nothing due today';
  $('collected').textContent = money(totals.collected);
  $('total').textContent = money(totals.rent);
  $('recordCount').textContent =
    recordCount === 1 ? '1 rent record' : recordCount + ' rent records';
  const monthSelect = $('monthFilter');
  const monthKey = months.join(',');
  if (monthSelect.dataset.months !== monthKey) {
    monthSelect.replaceChildren(
      new Option('All months', ''),
      ...months.map((value) => new Option(displayMonth(value), value))
    );
    monthSelect.dataset.months = monthKey;
  }
  monthSelect.value = month;
  $('deadlineFilter').value = deadline;
  $('deadlineFilter').parentElement.classList.toggle('active', deadline !== 'all');
  const banner = $('total').closest('.banner');
  banner.classList.toggle('large-values', totals.rent >= 1000000);
  $('progress').style.width = totals.percent + '%';
  $('pct').textContent = totals.percent + '%';
  $('tabs').innerHTML = Object.entries(tabs)
    .map(
      ([id, label]) =>
        `<button data-filter="${id}" aria-pressed="${payment === id}">${label} <span>${counts[id]}</span></button>`
    )
    .join('');
  $('subtotal').innerHTML = subtotalText(visible.length, subtotal);
  $('rows').innerHTML = visible.map(recordRow).join('');
  $('empty').hidden = visible.length > 0;
  $('startup').hidden = true;
}

export function setStorageWarning(message = '') {
  const status = $('storage');
  status.textContent = message || 'Saved in this browser only. Use fictional details.';
  status.toggleAttribute('data-warning', Boolean(message));
}

function show(title, content) {
  modal.innerHTML = `<div class="between">
    <h2 id="heading">${escapeHTML(title)}</h2>
    <button class="icon-btn close" data-do="close" aria-label="Close">${icon('close')}</button>
  </div>${content}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  (modal.querySelector('[autofocus]') || modal.querySelector('.close')).focus();
}

export function closeModal() {
  modal.close();
}

export function toast(message) {
  clearTimeout(notification);
  $('toast').textContent = message;
  notification = setTimeout(() => ($('toast').textContent = ''), 3800);
}

function card(account) {
  const { record, received, balance } = account;
  return `<div class="card">
    <div class="between">${identity(account)}
      <div>${badge(account)}<small class="deadline">Due ${displayDate(record.due)}</small></div>
    </div>
    <div class="numbers">
      <div><small>Rent</small><b>${money(record.rent)}</b></div>
      <div><small>Received</small><b>${money(received)}</b></div>
      <div><small>Balance</small><b>${money(balance)}</b></div>
    </div>
  </div>`;
}

function buttons(label, danger = false) {
  return `<div class="notice" id="notice" role="alert"></div>
    <div class="bottom">
      <button class="btn" type="button" data-do="close">Cancel</button>
      <button class="btn primary ${danger ? 'danger' : ''}" type="submit">${label}</button>
    </div>`;
}

export function confirmAction(title, question, action, onConfirm) {
  show(title, `<form><p>${escapeHTML(question)}</p>${buttons(action, true)}</form>`);
  modal.querySelector('form').onsubmit = (event) => {
    event.preventDefault();
    onConfirm();
  };
}

export function showPaymentForm(account, onSave) {
  const { balance } = account;
  const today = localDay();
  const methods = PAYMENT_METHODS.map(
    (method, i) => `<label>
    <input type="radio" name="method" value="${method}" ${i === 0 ? 'checked' : ''}>
    <span>${method}</span></label>`
  ).join('');
  show(
    'Record payment',
    `${card(account)}
    <form id="payment">
      <div class="between">
        <label class="field" for="amount">Amount received</label>
        <button class="text-btn" type="button" id="full">Full balance</button>
      </div>
      <div class="field money">
        <input id="amount" inputmode="numeric" maxlength="9" placeholder="0" required autofocus>
      </div>
      <p id="preview" class="preview" aria-live="polite"></p>
      <fieldset><legend>Payment method</legend><div class="methods">${methods}</div></fieldset>
      <label class="field">Payment date
        <input type="date" id="paidDate" value="${today}" max="${today}" required>
      </label>
      <small class="payment-note">Manual entry only. This demo cannot verify UPI or bank transfers.</small>
      ${buttons('Save payment')}
    </form>`
  );

  function preview() {
    const text = $('amount').value.trim();
    const result = paymentPreview(text, balance);
    $('notice').textContent =
      text && !result ? `Enter a whole amount from ₹1 to ${money(balance)}.` : '';
    $('preview').textContent = result ? `Balance after payment  ${money(result.remaining)}` : '';
    return result;
  }
  $('full').onclick = () => {
    $('amount').value = balance;
    preview();
  };
  $('amount').oninput = preview;
  $('payment').onsubmit = (event) => {
    event.preventDefault();
    const result = preview();
    if (!result) return;
    const method = new FormData(event.target).get('method');
    const error = onSave({ amount: result.amount, method, date: $('paidDate').value });
    if (error) $('notice').textContent = error;
  };
}

export function showHistory(account) {
  const list = account.record.payments
    .slice()
    .reverse()
    .map(
      (payment) => `
    <div class="entry between">
      <div>${escapeHTML(payment.method)}<small>${displayDate(payment.date, true)}</small></div>
      <b>${money(payment.amount)}</b>
    </div>`
    )
    .join('');
  show(
    'Rent details',
    `${card(account)}
    <div data-id="${account.id}">
      <div class="between"><h3>Payment history</h3>
        <button data-do="edit" class="text-btn">Edit details</button>
      </div>
      ${list || '<p>No payments recorded yet.</p>'}
      ${list ? '<button data-do="undo" class="text-btn danger">Undo last entry</button>' : ''}
      ${
        account.balance
          ? `<div class="bottom">
        <button class="btn" data-do="remind">Remind</button>
        <button class="btn primary" data-do="pay">Record payment</button>
      </div>`
          : ''
      }
    </div>`
  );
}

export function showRecordForm(record, selectedMonth, onSave) {
  const adding = !record;
  const month = selectedMonth || localDay().slice(0, 7);
  const values = record ?? {
    name: '',
    unitType: 'Room',
    room: '',
    rent: '',
    billingMonth: month,
    due: suggestedDueDate(month),
  };
  show(
    adding ? 'Add rent record' : 'Edit rent record',
    `<form id="rentForm">
    <div class="form-pair">
      <label class="field">Unit type<select id="unitType">${UNIT_TYPES.map((type) => `<option>${type}</option>`).join('')}</select></label>
      <label class="field"><span id="numberLabel">Room number</span><input id="room" maxlength="14" autocomplete="off" required autofocus></label>
    </div>
    <label class="field">Resident name <small>(optional)</small><input id="name" placeholder="Use a fictional name" maxlength="35" autocomplete="off"></label>
    <label class="field">Billing month<input type="month" id="billingMonth" placeholder="YYYY-MM" required></label>
    <label class="field">Rent amount<div class="money">
      <input id="rent" inputmode="numeric" maxlength="7" placeholder="0" required>
    </div></label>
    <label class="field">Due date<input type="date" id="due" required></label>
    ${buttons(adding ? 'Add rent record' : 'Save changes')}
  </form>`
  );
  const fields = ['name', 'unitType', 'room', 'billingMonth', 'rent', 'due'];
  for (const field of fields) $(field).value = values[field];
  function labelUnit() {
    $('numberLabel').textContent = $('unitType').value + ' number';
    $('room').placeholder = $('unitType').value === 'Bed' ? 'e.g. 101-A' : 'e.g. 101';
  }
  labelUnit();
  $('unitType').onchange = labelUnit;
  let manualDeadline = !adding;
  $('due').oninput = () => {
    manualDeadline = true;
  };
  $('billingMonth').onchange = () => {
    if (!manualDeadline) $('due').value = suggestedDueDate($('billingMonth').value);
  };
  $('rentForm').onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(fields.map((field) => [field, $(field).value.trim()]));
    const error = onSave(data);
    if (error) $('notice').textContent = error;
  };
}

export function showReminder(account, message) {
  show(
    'WhatsApp reminder',
    `${card(account)}
    <label class="field">Message<textarea id="message"></textarea></label>
    <p>Check the balance before pasting into WhatsApp. Nothing is sent from this demo.</p>
    <div id="notice" class="notice" role="alert"></div>
    <div class="bottom">
      <button class="btn" data-do="close">Close</button>
      <button class="btn primary" id="copyMessage">${icon('copy')}Copy reminder</button>
    </div>`
  );
  $('message').value = message;
  $('copyMessage').onclick = copyReminder;
}

async function copyReminder() {
  const field = $('message');
  if (!field.value.trim()) {
    $('notice').textContent = 'Enter a message to copy.';
    return;
  }
  try {
    await navigator.clipboard.writeText(field.value);
  } catch {
    if (!field.isConnected) return;
    field.focus();
    field.select();
    let copied = false;
    try {
      copied = document.execCommand?.('copy');
    } catch {
      /* Leave the text selected. */
    }
    if (!copied) {
      $('notice').textContent = 'Copy the selected text manually in this browser.';
      return;
    }
  }
  if (field.isConnected) {
    closeModal();
    toast('Reminder copied. Nothing was sent.');
  }
}

export function showGuide() {
  show(
    'How it works',
    `<div class="guide">
    <h3>1. Choose a billing month</h3>
    <p>The banner totals all rent records for that month. Add one bill per room or bed each month. Use a unique bed number such as 101-A.</p>
    <h3>2. Record a payment</h3>
    <p>Enter the amount received, method and date. Select a name or unit to view the payment history, undo the last entry or edit the bill.</p>
    <h3>3. Check who needs a reminder</h3>
    <p>Pending means nothing has been paid. Partial means a balance remains after a payment. Filter either group by Overdue to find missed deadlines. Due now also includes today.</p>
    <p>Remind creates an editable WhatsApp message. Copy it for review. Nothing is sent automatically.</p>
    <h3>About this demo</h3>
    <p>Use fictional details only. Entries stay in this browser. The demo does not collect money or verify UPI or bank transfers.</p>
    <div class="bottom"><button class="btn primary" data-do="close">Got it</button></div></div>`
  );
}

export function clearSearch() {
  $('query').value = '';
}

// Delegate button clicks so replacing the resident rows never adds duplicate listeners.
export function bindControls(actions, onFilter) {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.filter) {
      onFilter('payment', button.dataset.filter);
      $('tabs').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
      return;
    }
    const action = actions[button.dataset.do];
    if (action) {
      const id = button.closest('[data-id]')?.dataset.id;
      action(id === undefined ? undefined : Number(id));
    }
  });
  $('monthFilter').addEventListener('change', (event) => onFilter('month', event.target.value));
  $('deadlineFilter').addEventListener('change', (event) =>
    onFilter('deadline', event.target.value)
  );
  $('query').addEventListener('input', (event) => onFilter('search', event.target.value));
}
