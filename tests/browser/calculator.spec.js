import {expect, test} from '@playwright/test';

const textureRequests = /^https:\/\/(cdn\.jsdelivr\.net|raw\.githubusercontent\.com|assets\.mcasset\.cloud)\//;

test.beforeEach(async ({page}) => {
  await page.route(textureRequests, route => route.abort());
});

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
  await expect(page.locator('#item option')).toHaveCount(15);
  await expect(page.locator('#item-icon')).toHaveAttribute('src', /assets\.mcasset\.cloud.*diamond_sword\.png$/);
  await expect(page.locator('#item-icon')).toBeHidden();
  await add(page, 'sharpness', 4);
  await expect(page.locator('#enchantment option[value=smite]')).toHaveCount(0);
  await expect(page.locator('#enchantment option[value=sharpness]')).toHaveCount(0);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  await expect(page.locator('#results .metric')).toHaveCount(4);
  await expect(page.locator('#results .primary-metric')).toContainText('Per treasure chest');
  await expect(page.getByText('Per End Ship', {exact: true})).toHaveCount(0);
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

test('shares and renders a nonzero rare result in scientific notation', async ({context, page}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const rare = [
    'bane_of_arthropods:5', 'fire_aspect:2', 'knockback:2', 'looting:3',
    'mending:1', 'sweeping_edge:3', 'unbreaking:3', 'vanishing_curse:1',
  ];
  const payload = new URLSearchParams([['v', '1.21.8'], ...rare.map(e => ['e', e])]);
  await open(page, './?' + payload);
  await page.getByRole('button', {name: 'Copy link'}).click();
  await expect(page.getByRole('status')).toHaveText('Link copied.');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(url).searchParams.getAll('e')).toEqual(rare);
  await open(page, url);
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  await expect(page.locator('.primary-metric strong').first()).toHaveText('9.7509e-8%');
  await expect(page.locator('.primary-metric small').first()).toHaveText('1 in 1.0255e+9');
});

test('offers equivalent version ranges and keeps legacy version links working', async ({context, page}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const picker = page.getByLabel('Version range');
  await open(page, './?v=1.12.2&item=diamond_boots&mode=at-least&e=frost_walker:2');
  await expect(picker.locator('option')).toHaveText(['1.21.11–26.3', '1.21.9–1.21.10', '1.14.3–1.21.8', '1.11.1–1.13.2']);
  await expect(picker).toHaveValue('1.11.1-1.13.2');
  await expect(page.getByRole('button', {name: 'Remove Frost Walker II'})).toBeVisible();
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  await page.getByText('Calculation breakdown').click();
  await expect(page.getByText(/Java 1\.11\.1–1\.13\.2 \(reference data 1\.21\.8\)/)).toBeVisible();

  await page.getByRole('button', {name: 'Copy link'}).click();
  await expect(page.getByRole('status')).toHaveText('Link copied.');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(url).searchParams.get('v')).toBe('1.11.1-1.13.2');
  await open(page, url);
  await expect(picker).toHaveValue('1.11.1-1.13.2');

  await picker.selectOption('1.14.3-1.21.8');
  await expect(page.getByRole('button', {name: 'Remove Frost Walker II'})).toBeVisible();

  await open(page, './?v=1.21.8');
  await expect(picker).toHaveValue('1.14.3-1.21.8');
  await open(page, './?v=1.14.2');
  await expect(page.getByRole('status')).toContainText('unavailable settings');
  await open(page, './?v=1.21.9');
  await expect(picker).toHaveValue('1.21.9-1.21.10');
});

test('uses version-specific items and probabilities through the worker', async ({page}) => {
  await open(page, './?v=26.3&item=copper_horse_armor');
  const picker = page.getByLabel('Version range');
  await expect(page.getByLabel('Item', {exact: true})).toHaveValue('diamond_sword');
  await expect(page.getByRole('status')).toContainText('unavailable settings');
  await expect(page.locator('#item option[value=copper_horse_armor]')).toHaveCount(0);
  await page.getByText('At Least', {exact: true}).click();
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  await expect(page.locator('.metric').filter({hasText: 'Base item per draw'})).toContainText('3.37079%');

  await picker.selectOption('1.21.9-1.21.10');
  await expect(page.locator('#item option[value=diamond_spear]')).toHaveCount(0);
  await expect(page.locator('#item option[value=copper_horse_armor]')).toHaveCount(0);
  await expect(page.getByLabel('Item', {exact: true})).toHaveValue('diamond_sword');
  await page.getByRole('button', {name: 'Calculate odds'}).click();
  await expect(page.getByRole('status')).toHaveText('Calculation complete.');
  await expect(page.locator('.metric').filter({hasText: 'Base item per draw'})).toContainText('3.48837%');

  await picker.selectOption('1.14.3-1.21.8');
  await expect(page.locator('#item option[value=copper_horse_armor]')).toHaveCount(0);
  await expect(page.getByLabel('Item', {exact: true})).toHaveValue('diamond_sword');
});

test('uses a second texture source for the selected item when the first is unavailable', async ({page}) => {
  const alternate = 'https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/26.3/assets/minecraft/textures/item/diamond_spear.png';
  await page.route(alternate, route => route.fulfill({
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=', 'base64'),
  }));
  await open(page, './?item=diamond_spear');
  const icon = page.locator('#item-icon');
  await expect(icon).toHaveAttribute('src', alternate);
  await expect(icon).toBeVisible();
  await page.getByLabel('Item', {exact: true}).selectOption('diamond_pickaxe');
  await expect(icon).toHaveAttribute('src', /assets\.mcasset\.cloud.*diamond_pickaxe\.png$/);
  await expect(icon).toBeHidden();
});
