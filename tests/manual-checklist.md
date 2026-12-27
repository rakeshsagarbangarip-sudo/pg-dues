# PG Dues manual test checklist

**Run date** __________  **Browser and device** __________  **Tester** __________

Use a fresh private browser session with local storage enabled. Open [PG Dues](http://127.0.0.1:8000/) using the [local setup instructions](../README.md#run-locally). Keep the same tab, address and local calendar day throughout. Use fictional data only. **Reset demo** replaces every month in that browser’s register. Avoid it in any profile where you want to keep records.

Work through the steps in order. Check a box only when the actual result matches. If a step fails, note the step number, browser, inputs and actual result before continuing.

## 1. Check the starting register

- [ ] Select **All months**, **All** and **Any due date**. With no search text, expect 8 records, 2 pending, 3 partial and 3 paid. Expected rent is ₹64,000, collected ₹38,000, outstanding ₹26,000 and due now ₹16,000. Progress is 59%.
- [ ] Choose the current billing month. Expect 6 records and ₹48,500 expected, ₹22,500 collected and ₹26,000 outstanding. The previous month has 2 paid records and ₹0 outstanding. Return to **All months**.
- [ ] Try each due date filter with the **All** tab selected. The filtered subtotal above the list changes. The dashboard stays at the all-month totals.

| Filter | Visible records | Remaining amount |
| --- | --- | ---: |
| Overdue | Ananya and Arjun | ₹12,500 |
| Due today | Meera | ₹3,500 |
| Due now | Ananya, Arjun and Meera | ₹16,000 |
| Upcoming | Kabir and Diya | ₹10,000 |

- [ ] Combine **Overdue** and **Partial**. Only Ananya appears, with ₹3,000 received, ₹5,000 remaining and the **Overdue** badge. Switch to **Pending**. Only Arjun appears, with ₹7,500 remaining. Restore **All** and **Any due date**.
- [ ] Search for `room 101`. Only Ananya appears. Search for `no-such-unit` and use **Clear filters** to restore all 8 rows.

## 2. Settle overdue rent with one payment

- [ ] For Arjun, choose **Record payment** → **Full balance**. Expect ₹7,500 in the field and a ₹0 preview. Select **UPI**, use today’s date and save once.
- [ ] Arjun is **Paid**, with ₹0 balance. His row offers history and has no payment or reminder button. The dashboard shows ₹45,500 collected, ₹18,500 outstanding and ₹8,500 due now. **Overdue** now contains only Ananya.
- [ ] Refresh. Open Arjun’s history and confirm exactly one ₹7,500 UPI entry dated today. Choose **Undo last entry** and confirm. Refresh again. His overdue balance is ₹7,500, his history is empty, and the starting totals from section 1 are restored.

## 3. Add a bill and record instalments

- [ ] Use **Add rent**. Select **Bed**, enter `QA-1`, leave the name blank, keep the current billing month and set ₹8,000 rent due today. Save and refresh. Expect 9 records and one **Pending** entry for Bed QA-1.
- [ ] Attempt to add the same bed for the same month again. Expect a duplicate warning. Cancel and confirm there are still 9 records.
- [ ] Search for `QA-1`. Use **Record payment** separately for each of the three payments below. Enter plain digits and compare the balance preview before saving. Check every row of the table after saving. Expected rent stays ₹72,000 across all months.

| Step | Bed QA-1 received | Bed balance | Dashboard collected | Outstanding | Due now |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bill added | ₹0 | ₹8,000 | ₹38,000 | ₹34,000 | ₹24,000 |
| ₹3,000 UPI two days ago | ₹3,000 | ₹5,000 | ₹41,000 | ₹31,000 | ₹21,000 |
| ₹2,000 cash yesterday | ₹5,000 | ₹3,000 | ₹43,000 | ₹29,000 | ₹19,000 |
| ₹1,000 bank transfer today | ₹6,000 | ₹2,000 | ₹44,000 | ₹28,000 | ₹18,000 |

- [ ] Confirm **Partial** after each instalment. Refresh twice and find QA-1 again. Check that the balance is still ₹2,000. Open the bed’s history. All three amounts, methods and dates should appear once each, latest entry first.
- [ ] Open **Remind** for QA-1. The draft should mention the bed, billing month, ₹6,000 received, ₹2,000 remaining and “due today”. Copy it into a temporary plain-text note and compare the text. No message should be sent.

## 4. Reject bad entries and settle the remaining balance

- [ ] For QA-1 try saving each amount separately with today’s date. Try an empty field, `0`, `-1`, `1.5`, `abc`, `1e3` and `2001`. The final value exceeds the remaining balance by ₹1. Each attempt must be blocked and the dialog must stay open.
- [ ] Enter `100` and try tomorrow’s payment date. The date picker or form must prevent saving. Cancel and refresh. Verify three entries, ₹2,000 still owed and the last dashboard row in section 3.
- [ ] Choose **Full balance**. Confirm it fills ₹2,000. Save as **Cash** today, then refresh. Verify **Paid**, a ₹0 balance, exactly four history entries and no reminder. Expect ₹46,000 collected, ₹26,000 outstanding and ₹16,000 due now.
- [ ] Open history, choose **Undo last entry** and cancel. The account stays paid. Repeat and confirm the undo. Refresh. Only the final cash entry disappeared. The first three payments and the last row of section 3 are restored.

## 5. Check independent dates and months

- [ ] Open QA-1 → **Edit details**. Try reducing rent to ₹5,999. The app should reject rent below the ₹6,000 already collected. Restore ₹8,000, set the due date to yesterday and save. The bill appears under **Partial** + **Overdue**, with ₹2,000 left. Due now stays ₹18,000.
- [ ] Change only the due date to tomorrow. The same balance moves to **Upcoming**. Due now drops to ₹16,000. Outstanding stays ₹28,000 and the three payments remain intact.
- [ ] Add Bed QA-1 for **next month** with ₹8,000 rent due on the 10th of that month. Refresh and search for QA-1. The two bills should have separate balances of ₹2,000 and ₹8,000. Select next month and confirm the new bill has an empty history and ₹0 collected.

## 6. Check the interface on a phone and desktop

- [ ] On a phone or a narrow browser, inspect the register, add form, payment form, history and reminder. Amounts and buttons should be readable without sideways scrolling. With the keyboard open, scroll to the save and cancel buttons.
- [ ] On desktop, use Tab to reach the payment form controls and Escape to dismiss it. Reopen the form and cancel an unsaved entry. No payment or dashboard change should appear.
- [ ] Verify that entries say they are saved in this browser. If a storage warning appears, record it and repeat the refresh checks in a session with storage enabled.

**Result and unresolved issues** ________________________________________________________
