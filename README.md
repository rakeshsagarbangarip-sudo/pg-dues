# PG Dues

PG Dues helps a paying guest (PG) accommodation manager answer two questions at a glance. **How much rent is still outstanding? Which rooms or beds need a reminder today?**

A resident can pay in instalments, and two residents with the same balance can have different deadlines. PG Dues keeps a separate payment history and due date for each monthly bill.

[**Open the live demo**](https://rakeshsagarbangarip-sudo.github.io/pg-dues/) · [Run the browser tests](https://rakeshsagarbangarip-sudo.github.io/pg-dues/tests/test.html)

> **Prototype for fictional data only.** Every payment is entered manually. The demo cannot receive money, verify a transfer or send a message.

## Try it in one minute

The register opens with eight fictional bills. On a fresh visit, **All months** shows ₹64,000 expected, ₹38,000 collected and ₹26,000 outstanding.

1. Find **Room 101**. The rent is ₹8,000 and the resident has already paid ₹3,000 by UPI.
2. Choose **Record payment**, enter `2000`, select **Cash** and save. The balance falls to ₹3,000. The dashboard now shows ₹40,000 collected and ₹24,000 outstanding.
3. Choose **Partial**. Room 101 and Room 201 both owe ₹3,000. Select **Overdue** to see which one needs follow-up today. Only Room 101 remains.
4. Open the resident's name to see both payments. Choose **Remind** to review a draft with the remaining balance. Close the draft without sending anything.
5. Refresh the page. The payment should still be there. **Undo last entry** reverses the most recent entry on a bill. **Reset demo** replaces all saved months in this browser with fresh examples after confirmation.

## Features

- **Monthly rent records.** Add or edit a room or bed, billing month, amount and individual due date. Resident names are optional. Use separate bed numbers such as `101-A` and `101-B` when occupants pay separately.
- **Payment history.** Record full or partial payments by UPI, cash or bank transfer. Preview the remaining balance before saving. The form rejects future payment dates, zero, negative or fractional amounts and overpayments.
- **Dashboard and search.** Switch billing months to compare expected, collected and outstanding rent. Search by name, room, bed or month. Filters show a separate subtotal so the dashboard stays in context.
- **Follow-up.** Combine payment status with due date filters. Review and copy a WhatsApp reminder that includes the unit, billing month, amount outstanding and deadline.
- **Desktop and mobile layouts.** A table on larger screens becomes a list of cards on smaller screens.

## How balances and deadlines work

Each monthly bill stores rent and a list of payments. The app recalculates the balance from those entries every time it displays the register.

```text
Balance = monthly rent − sum of payments on that bill
Due now = overdue balances + balances due today
```

| Payment status | Meaning |
| --- | --- |
| Pending | No payment has been recorded. |
| Partial | At least one payment has been recorded and a balance remains. |
| Paid | The remaining balance is zero. |

**Overdue** is a deadline condition. A pending or partially paid bill becomes overdue the day after its due date. The row then shows the Overdue badge, and the original payment status remains available as a filter. A payment counts toward the bill's month even if the payment date falls in a later month.

## Technology stack

| Component | Implementation |
| --- | --- |
| Interface | HTML, responsive CSS and local SVG icons |
| Application logic | JavaScript ES modules and browser events |
| Persistence | Browser `localStorage` with JSON serialization |
| Tests | JavaScript in the browser, plus optional Node.js and Playwright tests in Chrome |
| Hosting | Static files served by GitHub Pages |

## Run locally

Use a modern browser and Python 3. The application requires no package installation, build step, API keys or database.

1. Clone the repository or download and extract its ZIP file.
2. Open a terminal in the folder containing `index.html`.
3. Start a local static server.

   ```sh
   python3 -m http.server 8000 --bind 127.0.0.1
   ```

4. Open [PG Dues locally](http://127.0.0.1:8000/) and keep the terminal open. Press **Ctrl+C** to stop the server.

On Windows, use `py -m http.server 8000 --bind 127.0.0.1`. If port 8000 is busy, change the port in both the command and URL. Serve the files over HTTP because browsers may block JavaScript modules on a `file://` URL.

## Tests

With the server running, open the [local test page](http://127.0.0.1:8000/tests/test.html). The expected result is **36 passed, 0 failed** across 25 payment tests and 11 storage tests. The checks use an isolated in-memory store and leave the open register untouched.

The [manual testing checklist](tests/manual-checklist.md) gives step-by-step inputs and expected results for payments, filters, reminders, validation and refreshes.

### Optional Chrome tests

With Node.js and Google Chrome installed, keep the server running and open a second terminal in the project root.

```sh
npm install --no-save --package-lock=false playwright
node --test tests/refresh.test.cjs
```

These two tests run at desktop and phone viewport widths. They use temporary Chrome profiles and real browser storage to check new bills, instalments, invalid amounts, settlement, undo and due date changes across reloads.

## Code guide

| File | Responsibility |
| --- | --- |
| [index.html](index.html) and [css/style.css](css/style.css) | Register layout, forms and responsive styling |
| [js/app.js](js/app.js) | Connects user actions, updates to records, storage and rendering |
| [js/ui.js](js/ui.js) | Renders the register, dialogs, payment previews and reminder drafts |
| [js/payments.js](js/payments.js) | Validates bills and payments, calculates totals and applies filters |
| [js/storage.js](js/storage.js) | Loads, checks and saves records under the key `pg-dues.demo.v1` |
| [js/sampleData.js](js/sampleData.js) | Generates fictional records with deadlines relative to the local date |
| [tests/](tests/) | Payment, storage and browser tests, plus the manual checklist |

## Prototype limitations

- **Local data only.** Records stay in the current browser profile and site origin. A visitor on another device sees a separate demo. Clearing site data can erase edits. When storage is unavailable, the app displays a warning and changes may be lost on refresh.
- **No access controls or backups.** There are no user accounts, shared database, automatic backups or safeguards for simultaneous edits. Use fictional details only.
- **Manual entries.** Selecting UPI or bank transfer records the method selected by the manager. The manager must verify the payment separately. Copying a reminder leaves sending it to the manager.
- **Monthly scope.** Each room or bed has one bill per billing month and one due date per bill. New months are added manually. Amounts are in whole Indian rupees. The app does not calculate late fees or support split deadlines.
