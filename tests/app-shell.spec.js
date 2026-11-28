// Phone app shell: tabs, coming back to an unfinished exercise, the back button, no sideways scrolling.
const { test, expect } = require('@playwright/test');
const { answerCurrent, openSettings, goTab } = require('./helpers');

test.skip(!!process.env.LIVE_URL, 'local-only suite');

test('Today shows one next step; the other sections are tabs', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Dnes', exact: true })).toBeVisible();
  await expect(page.locator('#stage .btn.primary')).toHaveCount(1);
  await expect(page.locator('#stage .btn.primary')).toHaveText('Začít den 1');
  await expect(page.locator('.steps li')).toHaveCount(4);
  for (const [t, heading] of [['course', 'Kurz'], ['practice', 'Procvičit'], ['dict', 'Slovník'], ['me', 'Karta postavy']]) {
    await goTab(page, t);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.locator(`#tabbar [data-tab="${t}"]`)).toHaveAttribute('aria-current', 'page');
  }
  // the tab bar is hidden while practising
  await goTab(page, 'today');
  await page.getByRole('button', { name: 'Začít den 1' }).click();
  await expect(page.locator('#tabbar')).toBeHidden();
  await page.locator('#back').click();
  await expect(page.locator('#tabbar')).toBeVisible();
});

test('reopening the app returns to the unfinished exercise; later, Today offers to finish it', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Začít den 1' }).click();
  await answerCurrent(page);
  await page.getByRole('button', { name: 'Další' }).click();
  const id = await page.locator('#stage .card').getAttribute('data-id');
  const segs = await page.locator('#progress .seg').count();

  // the phone dropped the app from memory: it opens right where it was
  await page.reload();
  await expect(page.locator('#progress')).toBeVisible();
  await expect(page.locator('#stage .card')).toHaveAttribute('data-id', id);
  await expect(page.locator('#progress .seg')).toHaveCount(segs);
  await expect(page.locator('#progress .seg.ok, #progress .seg.bad')).toHaveCount(1);

  // a practice set left half-way waits on Today
  await page.locator('#back').click();
  await goTab(page, 'practice');
  await page.locator('details.grp', { hasText: 'Předložky' }).locator('summary').click();
  await page.locator('details.grp', { hasText: 'Předložky' }).locator('.row').first().click();
  await answerCurrent(page);
  await page.getByRole('button', { name: 'Další' }).click();
  const id2 = await page.locator('#stage .card').getAttribute('data-id');
  await page.locator('#back').click();
  await goTab(page, 'today');
  await expect(page.locator('.resume')).toContainText('Rozpracované cvičení');

  // after a long break the app starts on Today, with the exercise offered there
  await page.evaluate(() => {
    for (const k of ['de-run-v1', 'de-ui-v1']) { const o = JSON.parse(localStorage.getItem(k)); o.t -= 3 * 3600e3; o.active = true; o.tab = 'practice'; localStorage.setItem(k, JSON.stringify(o)); }
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dnes', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dokončit' }).click();
  await expect(page.locator('#stage .card')).toHaveAttribute('data-id', id2);

  // throwing it away
  await page.locator('#back').click();
  await page.getByRole('button', { name: 'Zahodit' }).click();
  await expect(page.locator('.resume')).toHaveCount(0);
});

test('the phone back button closes the exercise or screen instead of leaving the app', async ({ page }) => {
  await page.goto('./');
  const url = page.url();
  await page.getByRole('button', { name: 'Začít den 1' }).click();
  await expect(page.locator('#progress')).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.getByRole('heading', { name: 'Dnes', exact: true })).toBeVisible();
  expect(page.url()).toBe(url);

  await goTab(page, 'course');
  await page.locator('.days .row').nth(1).click();
  await expect(page.getByRole('heading', { name: /Přídavná jména/ })).toBeVisible();
  await page.getByRole('button', { name: 'Začít lekci' }).click();
  await expect(page.locator('#progress')).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.getByRole('heading', { name: /Přídavná jména/ })).toBeVisible(); // back to the day it came from
  await page.evaluate(() => history.back());
  await expect(page.getByRole('heading', { name: 'Kurz', exact: true })).toBeVisible();
});

test('nothing scrolls sideways on a small phone', async ({ browser }) => {
  test.setTimeout(180000); // walks through every lesson and every kind of task
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const wide = (where) => page.evaluate((where) => {
    const vw = document.documentElement.clientWidth, out = [];
    if (window.innerWidth > vw + 1) out.push(where + ': page is wider than the phone (' + window.innerWidth + ' px)');
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > vw + 1 && el.offsetParent !== null) out.push(where + ': ' + el.tagName + '.' + el.className + ' → ' + Math.round(r.right));
    });
    return out.slice(0, 5);
  }, where);
  const found = [];
  await page.goto('./');
  for (const t of ['today', 'course', 'practice', 'dict', 'me']) {
    await goTab(page, t);
    await page.locator('#stage details:not([open]) > summary').evaluateAll((s) => s.forEach((x) => x.click()));
    found.push(...await wide(t));
  }
  await goTab(page, 'course');
  for (const w of [1, 2, 3, 4, 5, 6, 7]) {
    await page.locator('.wk-head', { hasText: 'Týden ' + w }).click();
    if ((await page.locator('.wk-head', { hasText: 'Týden ' + w }).getAttribute('aria-expanded')) !== 'true') await page.locator('.wk-head', { hasText: 'Týden ' + w }).click();
    found.push(...await wide('week ' + w));
  }
  // every lesson's theory (the widest tables live there)
  const nDays = await page.evaluate(() => window.BANK.plan.length);
  await page.locator('.wk-head', { hasText: 'Týden 1' }).click();
  await page.locator('.days .row').first().click();
  for (let i = 0; i < nDays; i += 1) {
    found.push(...await wide('day ' + (i + 1)));
    const theory = page.locator('.row.theory-row');
    if (await theory.count()) {
      await theory.click();
      await expect(page.locator('.theory')).toBeVisible();
      found.push(...await wide('theory day ' + (i + 1)));
      await page.locator('#back').click();
    }
    if (i < nDays - 1) await page.getByRole('button', { name: /^Den \d+ ›$/ }).click();
  }
  await goTab(page, 'practice');
  await page.getByRole('button', { name: /Tahák/ }).click();
  await page.locator('#stage details > summary').evaluateAll((s) => s.forEach((x) => x.click()));
  found.push(...await wide('tahák'));
  await openSettings(page);
  found.push(...await wide('settings'));
  // one task of each kind, before and after answering
  const kinds = await page.evaluate(() => {
    const out = {};
    window.BANK.sets.forEach((s) => (s.items || []).forEach((it) => { const k = it.kind + (it.passage ? 'p' : '') + (it.long ? 'l' : ''); if (!out[k]) out[k] = it; }));
    return Object.values(out);
  });
  await page.getByLabel('Cvičení ve formátu JSON').fill(JSON.stringify({ id: 'kinds', title: 'Všechny druhy úkolů', items: kinds }));
  await page.getByRole('button', { name: 'Načíst' }).click();
  await page.getByRole('button', { name: 'Začít' }).click();
  for (let i = 0; i < 80; i++) {
    found.push(...await wide('task ' + i));
    await answerCurrent(page);
    found.push(...await wide('feedback ' + i));
    const next = page.getByRole('button', { name: /^Další$|^Zobrazit výsledek$/ });
    const label = await next.textContent();
    await next.click();
    if (label === 'Zobrazit výsledek') break;
  }
  found.push(...await wide('summary'));
  expect(found).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(errors).toEqual([]);
  await ctx.close();
});
