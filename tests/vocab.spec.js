// "null" in feedback, growing the vocabulary, and my words coming back inside lessons.
const { test, expect } = require('@playwright/test');
const { answerCurrent, openSettings, goTab } = require('./helpers');

test.skip(!!process.env.LIVE_URL, 'local-only suite');

async function loadCustom(page, items) {
  await openSettings(page);
  await page.getByLabel('Cvičení ve formátu JSON').fill(JSON.stringify({ id: 'custom', title: 'Test', items }));
  await page.getByRole('button', { name: 'Načíst' }).click();
  await page.getByRole('button', { name: 'Začít' }).click();
}

// my words with the grammar the dictionary would store
const WORDS = {
  Hund: { w: 'der Hund', p: 'noun', g: 'm', pl: 'Hunde', cs: 'pes', def: '', a: 5, d: 0, s: [0, 0, 1], x: 1, ex: 'Der Hund bellt.', exf: 'Hund' },
  gehen: { w: 'gehen', p: 'verb', g: '', pl: '', cs: 'jít', def: '', a: 5, d: 0, s: [0, 0, 1], x: 1, pr: 'geht', pt: 'ging', p2: 'gegangen', aux: 'sein', ex: 'Ich gehe über die Straße.', exf: 'gehe' },
  schön: { w: 'schön', p: 'adj', g: '', pl: '', cs: 'krásný', def: '', a: 5, d: 0, s: [0, 0, 1], x: 1, cmp: 'schöner' },
  Kind: { w: 'das Kind', p: 'noun', g: 'n', pl: 'Kinder', cs: 'dítě', def: '', a: 5, d: 0, s: [0, 0, 1], x: 1, ex: 'Die Kinder spielten im Garten.', exf: 'Kinder' },
};
async function withWords(page) {
  await page.goto('./');
  await page.evaluate((words) => {
    const p = { v: 1, updated: 1, reset: 0, seen: {}, wrong: {}, fixed: {}, tagList: [], days: {}, done: {}, log: [], recent: [], dev: {}, words };
    localStorage.setItem('de-prog-v1', JSON.stringify(p));
  }, WORDS);
  await page.reload();
}
const run = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('de-run-v1')));

// answers the item on screen correctly using the saved exercise (works for generated word tasks too)
async function answerFromRun(page) {
  const r = await run(page);
  const it = r.ex.items[r.queue[0]];
  const card = page.locator('#stage .card');
  if (it.kind === 'choice') await card.locator('button.opt').filter({ hasText: new RegExp('^[a-d]\\)' + it.options[it.answer].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).click();
  else if (it.kind === 'fill') {
    await card.locator('input.gap').fill([].concat(it.answer)[0]);
    await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  } else await answerCurrent(page, { correct: true });
  await expect(card.locator('.fb')).toBeVisible();
  return it;
}

test('a correct sentence never shows "null" in the feedback', async ({ page }) => {
  await page.goto('./');
  const items = await page.evaluate(() => {
    const all = window.BANK.sets.flatMap((s) => s.items || []);
    return ['order', 'sentence', 'listen'].map((k) => all.find((i) => i.kind === k));
  });
  await loadCustom(page, items);
  for (let i = 0; i < items.length; i++) {
    await answerCurrent(page, { correct: true });
    const fb = page.locator('#stage .fb');
    await expect(fb).toHaveClass(/ok/);
    await expect(fb).not.toContainText('null');
    await page.getByRole('button', { name: /^Další$|^Zobrazit výsledek$/ }).click();
  }
});

test('my own word: the dictionary fills in the grammar; an unknown word needs a translation', async ({ page }) => {
  await page.goto('./');
  await goTab(page, 'dict');
  const d = page.locator('.dict');
  await d.getByRole('button', { name: /Moje slovíčka \(\d+\)/ }).click();
  await d.getByLabel('Nové slovo německy').fill('der Hund');
  await d.getByRole('button', { name: '+ Přidat slovo' }).click();
  await expect(d.locator('#grow')).toContainText('✓ Přidáno: der Hund = pes');
  await expect(d.getByRole('button', { name: 'Moje slovíčka (1)' })).toBeVisible();

  await d.getByLabel('Nové slovo německy').fill('Quatschwortxy');
  await d.getByRole('button', { name: '+ Přidat slovo' }).click();
  await expect(d.locator('#grow .err')).toContainText('napiš k němu i český význam');
  await d.getByLabel('Význam česky').fill('nesmyslné slovo');
  await d.getByRole('button', { name: '+ Přidat slovo' }).click();
  await expect(d.locator('#grow')).toContainText('✓ Přidáno: Quatschwortxy = nesmyslné slovo');

  const words = await page.evaluate(() => JSON.parse(localStorage.getItem('de-prog-v1')).words);
  expect(words.Hund).toMatchObject({ w: 'der Hund', p: 'noun', g: 'm', pl: 'Hunde', cs: 'pes', src: 'own', x: 1 });
  expect(words.Quatschwortxy).toMatchObject({ cs: 'nesmyslné slovo', src: 'own' });
  await expect(d.locator('#mine-list')).toContainText('Quatschwortxy');
  await expect(d.locator('#mine-list')).toContainText('der Hund, die Hunde');
});

test('suggested new words by level can be added one by one or all at once', async ({ page }) => {
  await page.goto('./');
  await goTab(page, 'practice');
  await page.getByRole('button', { name: /Nová slovíčka/ }).click();
  const grow = page.locator('.dict #grow');
  await grow.getByRole('button', { name: /^A1 –/ }).click();
  const rows = grow.locator('.reslist li');
  await expect(rows).toHaveCount(8);
  const first = (await rows.first().locator('.grow').textContent()).trim();
  await rows.first().getByRole('button', { name: '+ Přidat', exact: true }).click();
  await expect(rows.first().getByRole('button', { name: '✓ Přidáno' })).toBeDisabled();
  await grow.getByRole('button', { name: 'Přidat všechna' }).click();
  await expect(page.locator('.dict').getByRole('button', { name: 'Moje slovíčka (8)' })).toBeVisible();
  const words = await page.evaluate(() => JSON.parse(localStorage.getItem('de-prog-v1')).words);
  expect(Object.values(words).every((w) => w.src === 'new' && w.cs && w.x === 1)).toBe(true);

  // "Jiná slova" brings words that aren't in the list yet
  await grow.getByRole('button', { name: 'Jiná slova' }).click();
  await expect(rows).toHaveCount(8);
  await expect(grow.locator('.reslist')).not.toContainText(first.split(/\s/)[0] + first.split(/\s/)[1]);
  await expect(grow.getByRole('button', { name: '+ Přidat', exact: true })).toHaveCount(8);
});

test('my words come back inside lessons, in different kinds of tasks', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await withWords(page);
  await goTab(page, 'practice');
  await page.locator('details.grp').first().locator('summary').click();
  await page.locator('details.grp').first().locator('button.row').first().click();
  const r = await run(page);
  const mine = r.ex.items.filter((it) => it._word);
  expect(mine.length).toBeGreaterThanOrEqual(1);
  expect(r.ex.items[0]._word).toBeUndefined(); // the lesson starts with its own topic

  // switched off: lessons are only the lesson
  await page.locator('#back').click();
  await page.evaluate(() => { localStorage.removeItem('de-run-v1'); localStorage.setItem('de-mixwords-v1', 'off'); });
  if (!(await page.locator('details.grp').first().getAttribute('open'))) await page.locator('details.grp').first().locator('summary').click();
  await page.locator('details.grp').first().locator('button.row').nth(1).click();
  expect((await run(page)).ex.items.filter((it) => it._word)).toHaveLength(0);
  await page.locator('#back').click();
  await page.evaluate(() => { localStorage.removeItem('de-run-v1'); localStorage.setItem('de-mixwords-v1', 'on'); });

  // the word drill: every kind of task renders, accepts the right answer and never says "null"
  const kinds = new Set();
  const need = ['art', 'pf', 'pl', 'pt', 'tr'];
  for (let round = 0; round < 20 && !need.every((k) => kinds.has(k)); round++) {
    await page.evaluate(() => localStorage.removeItem('de-run-v1'));
    await goTab(page, 'practice');
    await page.getByRole('button', { name: /^Moje slovíčka/ }).click();
    for (let n = 0; n < 40; n++) {
      const it = await answerFromRun(page);
      kinds.add(it.id.split(':')[2] || 'tr');
      const fb = page.locator('#stage .fb');
      await expect(fb).toHaveClass(/ok/);
      await expect(fb).not.toContainText(/null|undefined/);
      const next = page.getByRole('button', { name: /^Další$|^Zobrazit výsledek$/ });
      const label = await next.textContent();
      await next.click();
      if (label === 'Zobrazit výsledek') break;
    }
    await page.locator('#back').click();
  }
  expect([...kinds]).toEqual(expect.arrayContaining(need));
  expect(errors).toEqual([]);
});
