// Optional browser test. See README.md for setup. Every run uses a fresh profile.
const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

const url = 'http://127.0.0.1:' + (process.env.PG_DUES_PORT || '8000') + '/';

for (const width of [1280, 390]) {
  test(`New bill, instalments, settlement and undo survive reload at ${width}px`, async (t) => {
    const browser = await chromium.launch({ channel: 'chrome' });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      timezoneId: 'Asia/Kolkata',
    });
    page.setDefaultTimeout(5000);
    await page.clock.setFixedTime(new Date('2026-12-27T12:00:00+05:30'));
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(url);

    const bill = page.locator('tbody tr').filter({ hasText: 'Bed QA-1' });
    const submit = () => page.locator('dialog button[type=submit]').click();
    const openPayment = () => bill.locator('[data-do=pay]').click();
    async function pay(amount, method, date) {
      await openPayment();
      if (amount === 'full') await page.click('#full');
      else await page.fill('#amount', amount);
      await page.locator('label').filter({ hasText: method }).click();
      await page.fill('#paidDate', date);
      await submit();
      assert.equal(await page.locator('dialog').isVisible(), false);
    }

    async function checkBill(status, balance, collected, outstanding, dueNow) {
      assert.equal(await bill.locator('.status').innerText(), status);
      assert.equal(await bill.locator('.balance').innerText(), balance);
      assert.equal(await page.innerText('#total'), '₹72,000');
      assert.equal(await page.innerText('#collected'), collected);
      assert.equal(await page.innerText('#outstanding'), outstanding);
      assert.equal(await page.innerText('#due-now'), dueNow + ' due now');
    }

    const history = [
      ['Bank transfer', '27 Dec 2026', '₹1,000'],
      ['Cash', '26 Dec 2026', '₹2,000'],
      ['UPI', '25 Dec 2026', '₹3,000'],
    ];
    async function checkHistory(expected) {
      await bill.locator('.identity').click();
      const entries = page.locator('dialog .entry');
      assert.equal(await entries.count(), expected.length);
      for (const [index, [method, date, amount]] of expected.entries()) {
        const entry = entries.nth(index);
        assert.equal(await entry.locator('small').innerText(), date);
        assert.equal(await entry.locator('b').innerText(), amount);
        assert.equal((await entry.locator('div').innerText()).split('\n')[0], method);
      }
      await page.keyboard.press('Escape');
    }

    await page.click('[data-do=add]');
    await page.selectOption('#unitType', 'Bed');
    await page.fill('#room', 'QA-1');
    await page.fill('#rent', '8000');
    await submit();
    await page.reload();
    await checkBill('Pending', '₹8,000', '₹38,000', '₹34,000', '₹24,000');
    await pay('3000', 'UPI', '2026-12-25');
    await checkBill('Partial', '₹5,000', '₹41,000', '₹31,000', '₹21,000');
    await pay('2000', 'Cash', '2026-12-26');
    await checkBill('Partial', '₹3,000', '₹43,000', '₹29,000', '₹19,000');
    await pay('1000', 'Bank transfer', '2026-12-27');

    // Failed submissions must leave the real browser storage unchanged.
    const stored = () => page.evaluate(() => localStorage.getItem('pg-dues.demo.v1'));
    const before = await stored();
    assert.ok(before);
    await openPayment();
    for (const bad of ['', '0', '-1', '1.5', 'abc', '2001']) {
      await page.fill('#amount', bad);
      await submit();
      assert.equal(await page.locator('dialog').isVisible(), true);
      assert.equal(await stored(), before);
    }
    await page.keyboard.press('Escape');
    await page.reload();
    await checkBill('Partial', '₹2,000', '₹44,000', '₹28,000', '₹18,000');
    await checkHistory(history);

    await pay('full', 'Cash', '2026-12-27');
    await page.reload();
    await checkBill('Paid', '₹0', '₹46,000', '₹26,000', '₹16,000');
    assert.equal(await bill.locator('[data-do=remind], [data-do=pay]').count(), 0);
    await checkHistory([['Cash', '27 Dec 2026', '₹2,000'], ...history]);

    await bill.locator('.identity').click();
    await page.click('dialog [data-do=undo]');
    await submit();
    await page.reload();
    await checkBill('Partial', '₹2,000', '₹44,000', '₹28,000', '₹18,000');
    await checkHistory(history);

    // Changing a deadline must never change the amount received or the payment dates.
    async function changeDeadline(date) {
      await bill.locator('.identity').click();
      await page.click('dialog [data-do=edit]');
      await page.fill('#due', date);
      await submit();
      await page.reload();
    }
    await changeDeadline('2026-12-26');
    await page.selectOption('#deadlineFilter', 'late');
    await page.click('[data-filter=partial]');
    await checkBill('Overdue', '₹2,000', '₹44,000', '₹28,000', '₹18,000');
    await changeDeadline('2026-12-28');
    await page.selectOption('#deadlineFilter', 'soon');
    await checkBill('Partial', '₹2,000', '₹44,000', '₹28,000', '₹16,000');
    await checkHistory(history);
    assert.deepEqual(errors, []);
  });
}
