import {expect, test} from '@playwright/test';

async function open(page, url = './') {
  await page.goto(url);
  await expect(page.getByRole('button', {name: 'Calculate odds'})).toBeEnabled();
}

async function add(page, id, rank) {
  await page.getByLabel('Enchantment', {exact: true}).selectOption(id);
  await page.getByLabel('Level', {exact: true}).selectOption(String(rank));
  await page.getByRole('button', {name: 'Add', exact: true}).click();
}

test('loads all item choices, filters conflicting enchants and recalculates both modes', async ({page}) => {
  const failed = [];
  page.on('pageerror', error => failed.push(error.message));
  page.on('response', response => {
    if (!response.ok()) failed.push(response.url());
  });
  await open(page);
  await expect(page.locator('#item option')).toHaveCount(14);
  await expect(page.locator('#item-icon')).toHaveJSProperty('complete', true);
  await add(page, 'sharpness', 4);
  await expect(page.locator('#enchantment option[value=smite]')).toHaveCount(0);
  await expect(page.locator('#enchantment option[value=sharpness]')).toHaveCount(0);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  const exact = parseFloat(await page.locator('.primary-metric strong').first().textContent());
  await page.getByText('Calculation breakdown').click();
  await expect(page.locator('.chart span')).toHaveCount(20);
  await page.getByText('At Least', {exact: true}).click();
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  const atLeast = parseFloat(await page.locator('.primary-metric strong').first().textContent());
  expect(atLeast).toBeGreaterThan(exact);
  await page.getByLabel('Item', {exact: true}).selectOption('iron_boots');
  await expect(page.getByRole('button', {name: 'Remove Sharpness IV'})).toHaveCount(0);
  await expect(page.locator('#enchantment option[value=thorns]')).toHaveCount(0);
  await expect(page.locator('#enchantment option[value=frost_walker]')).toHaveCount(1);
  expect(failed).toEqual([]);
});

test('restores a share link and rejects incompatible or malformed configurations', async ({page}) => {
  await open(page, './?v=1.21.8&item=diamond_boots&mode=at-least&e=frost_walker:2&e=depth_strider:3&e=__proto__:1');
  await expect(page.getByLabel('Item', {exact: true})).toHaveValue('diamond_boots');
  await expect(page.getByRole('radio', {name: 'At Least'})).toBeChecked();
  await expect(page.getByRole('button', {name: 'Remove Frost Walker II'})).toBeVisible();
  await expect(page.getByRole('status')).toContainText('unavailable settings');
  await expect(page.locator('#enchantment option[value=depth_strider]')).toHaveCount(0);
  await page.getByRole('button', {name: 'Remove Frost Walker II'}).click();
  await expect(page.locator('#enchantment option[value=depth_strider]')).toHaveCount(1);
});

test('fits a smartphone viewport and renders zero-hit results', async ({page}) => {
  await page.setViewportSize({width: 360, height: 800});
  await open(page);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toContainText('cannot be found');
  await expect(page.locator('.primary-metric strong').first()).toHaveText('0%');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('recovers from a worker load failure', async ({page}) => {
  await page.route('**/calculation-worker.js', route => route.abort());
  await open(page);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toContainText('Could not start');
  await page.unroute('**/calculation-worker.js');
  await add(page, 'unbreaking', 3);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
});

test('cancels a pending calculation and starts another', async ({page}) => {
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route('**/calculation-worker.js', async route => {
    await gate;
    await route.abort().catch(() => {});
  });
  await open(page);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await page.getByRole('button', {name: 'Cancel'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation cancelled.');
  resume();
  await page.unroute('**/calculation-worker.js');
  await add(page, 'unbreaking', 3);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
});
