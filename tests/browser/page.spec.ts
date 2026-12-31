import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import recorded from '../../data/recorded-runs.json' with { type: 'json' };

const lines = (events: object[]) => events.map((e) => `${JSON.stringify(e)}\n`).join('');

test('shows a whole run at once, with marks on the words they are about', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(3);
  const second = page.getByRole('article', { name: 'Draft 2' });
  await expect(second.locator('mark')).toHaveText('keeps your gear safe1');
  await expect(second).toContainText('sent back');
  await expect(page.getByText('Approved in round 3')).toBeVisible();
});

test('changes product with the keyboard and plays the run', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Tidebag 20 dry bag' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Ember Nook kettle' })).toBeChecked();
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('button', { name: 'Play step by step' }).click();
  await expect(page.getByText('Approved in round 2')).toBeVisible();
});

test('hides the live button when no model is connected', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: /Run it live/ })).toHaveCount(0);
});

test('shows a live run as it arrives', async ({ page }) => {
  await page.route('/api/status', (r) => r.fulfill({ json: { left: 5 } }));
  await page.route('/api/runs', (r) => r.fulfill({ body: lines(recorded.lantern) }));
  await page.goto('/');
  await page.getByRole('radio', { name: 'Harrow 300 lantern' }).check();
  await page.getByRole('button', { name: 'Run it live, 5 left today' }).click();
  await expect(page.getByText(/^Live run/)).toBeVisible();
  await expect(page.getByText('One small fault may stay')).toBeVisible();
});

test('goes back to the recorded run when the live one breaks', async ({ page }) => {
  await page.route('/api/status', (r) => r.fulfill({ json: { left: 5 } }));
  await page.route('/api/runs', (r) => r.fulfill({ body: lines([recorded.drybag[0]!, { type: 'failed' }]) }));
  await page.goto('/');
  await page.getByRole('button', { name: /Run it live/ }).click();
  await expect(page.getByText('The live run did not finish')).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('has no accessibility faults and does not scroll sideways', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  expect(problems).toEqual([]);
});
