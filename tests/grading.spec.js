// Fewer false "wrong": synonyms, case notes, contractions, "my answer is right too", and the AI check (faked API).
const { test, expect } = require('@playwright/test');
const { openSettings } = require('./helpers');

test.skip(!!process.env.LIVE_URL, 'local-only suite');

async function loadCustom(page, items) {
  await openSettings(page);
  await page.getByLabel('Cvičení ve formátu JSON').fill(JSON.stringify({ id: 'custom', title: 'Test', items }));
  await page.getByRole('button', { name: 'Načíst' }).click();
  await page.getByRole('button', { name: 'Začít' }).click();
}
const bankItem = (page, prompt) => page.evaluate((p) => window.BANK.sets.flatMap((s) => s.items || []).find((i) => i.prompt && i.prompt.startsWith(p)), prompt);

async function fill(page, text) {
  const card = page.locator('#stage .card');
  await card.locator('input.gap').fill(text);
  await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(card.locator('.fb')).toBeVisible();
  return card.locator('.fb');
}

test('vocabulary: another translation from the dictionary counts, a wrong article does not', async ({ page }) => {
  await page.goto('./');
  const it = await bankItem(page, 'večeře →');
  expect(it.answer).toEqual(['das Abendessen']);
  await loadCustom(page, [{ ...it, id: 'v1' }, { ...it, id: 'v2' }]);
  const fb = await fill(page, 'das Abendbrot');
  await expect(fb).toHaveClass(/ok/);
  await expect(fb).toContainText('Taky správně – das Abendbrot = večeře');
  await expect(fb).toContainText('V kurzu je: das Abendessen');
  await page.getByRole('button', { name: 'Další' }).click();
  await expect(await fill(page, 'der Abendbrot')).toHaveClass(/bad/);
});

test('a case note in the answer is optional; contractions and hyphens count as the same', async ({ page }) => {
  await page.goto('./');
  const it = await bankItem(page, 'zúčastnit se →');
  expect(it.answer[0]).toBe('teilnehmen an + Dat.');
  await loadCustom(page, [
    { ...it, id: 't1' },
    { id: 's1', kind: 'sentence', cz: 'Jdu na nádraží.', answer: ['Ich gehe zum Bahnhof.'], tag: 'x' },
    { id: 'l1', kind: 'listen', text: 'Ich schreibe eine E-Mail.', tag: 'x' },
  ]);
  await expect(await fill(page, 'teilnehmen an')).toHaveClass(/ok/);
  await page.getByRole('button', { name: 'Další' }).click();
  const card = page.locator('#stage .card');
  await card.locator('textarea').fill('Ich gehe zu dem Bahnhof.');
  await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(card.locator('.fb')).toHaveClass(/ok/);
  await page.getByRole('button', { name: 'Další' }).click();
  await card.locator('textarea').fill('Ich schreibe eine Email.');
  await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(card.locator('.fb')).toHaveClass(/ok/);
});

test('"my answer is right too" works for fill-in tasks and is remembered', async ({ page }) => {
  await page.goto('./');
  const item = { id: 'f1', prompt: 'Ich wohne ___ Prag.', answer: ['in'], tag: 'x' };
  await loadCustom(page, [item]);
  await fill(page, 'bei');
  await page.getByRole('button', { name: 'Moje odpověď je taky správná' }).click();
  await expect(page.locator('.fb')).toHaveClass(/ok/);
  await expect(page.locator('.fb')).toContainText('Uznáno');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('de-prog-v1')).alt.f1)).toEqual(['bei']);
  await page.getByRole('button', { name: 'Zobrazit výsledek' }).click();
  await page.getByRole('button', { name: 'Zopakovat celé' }).click();
  await page.getByRole('button', { name: 'Začít' }).click();
  await expect(await fill(page, 'bei')).toHaveClass(/ok/); // accepted straight away next time
});

// --- AI (Claude API faked at the network level) ---
function claudeReply(obj) {
  return { status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn',
      content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(obj) }] }) };
}
async function withAi(page, cfg, handler) {
  const calls = [];
  await page.context().route('https://api.anthropic.com/**', (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
    calls.push({ headers: req.headers(), body: JSON.parse(req.postData()) });
    return route.fulfill(handler(calls[calls.length - 1]));
  });
  await page.goto('./');
  await page.evaluate((c) => localStorage.setItem('de-ai-v1', JSON.stringify(c)), cfg);
  await page.reload();
  return calls;
}

test('AI: the real reason is shown when the API refuses (no credit), the request is well-formed', async ({ page }) => {
  const calls = await withAi(page, { key: 'sk-ant-test', auto: false }, () => ({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }) }));
  await loadCustom(page, [{ id: 's1', kind: 'sentence', cz: 'Je mi zima.', answer: ['Mir ist kalt.'], tag: 'x' }]);
  const card = page.locator('#stage .card');
  await card.locator('textarea').fill('Ich bin kalt.');
  await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  expect(calls).toHaveLength(0); // automatic check switched off
  await card.getByRole('button', { name: 'Vysvětlit (AI)' }).click();
  await expect(card.locator('.err')).toContainText('Na účtu Anthropic není kredit');
  const c = calls[0];
  expect(c.headers['x-api-key']).toBe('sk-ant-test');
  expect(c.headers['anthropic-version']).toBe('2026-10-21');
  expect(c.headers['anthropic-dangerous-direct-browser-access']).toBe('true');
  expect(c.body).toMatchObject({ model: 'claude-opus-5-5', max_tokens: 16000, fallbacks: 'default' });
  expect(c.body.output_config.format.type).toBe('json_schema');
  expect(c.body.messages[0].content).toContain('Ich bin kalt.');
});

test('AI: a wrong-marked answer that Claude confirms is accepted automatically', async ({ page }) => {
  const calls = await withAi(page, { key: 'sk-ant-test' }, () => claudeReply({ verdict: 'correct', corrected: 'Ich wohne bei Prag.', errors: [], summary: 'bei Prag = u Prahy.' }));
  await loadCustom(page, [{ id: 'f1', prompt: 'Ich wohne ___ Prag.', answer: ['in'], tag: 'x' }]);
  await fill(page, 'bei');
  await expect(page.locator('.fb')).toHaveClass(/ok/);
  await expect(page.locator('.fb')).toContainText('Claude potvrdil, že tvoje odpověď je taky správně');
  expect(calls).toHaveLength(1);
  expect(calls[0].body.messages[0].content).toContain('Doplňovací úkol');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('de-prog-v1')).alt.f1)).toEqual(['bei']);
});

test('AI: a real mistake stays a mistake and gets explained', async ({ page }) => {
  await withAi(page, { key: 'sk-ant-test' }, () => claudeReply({ verdict: 'wrong', corrected: 'Mir ist kalt.', errors: [{ wrong: 'Ich bin kalt', right: 'Mir ist kalt', explanation: 'S pocity se používá 3. pád.' }], summary: '' }));
  await loadCustom(page, [{ id: 's1', kind: 'sentence', cz: 'Je mi zima.', answer: ['Mir ist kalt.'], tag: 'x' }]);
  const card = page.locator('#stage .card');
  await card.locator('textarea').fill('Ich bin kalt.');
  await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(card.locator('.ai')).toContainText('S pocity se používá 3. pád.');
  await expect(card.locator('.fb')).toHaveClass(/bad/);
});

test('AI: "Vyzkoušet klíč" in settings reports whether the key works', async ({ page }) => {
  await withAi(page, { key: 'sk-ant-test' }, () => claudeReply({ text: 'Es funktioniert.' }));
  await openSettings(page);
  await page.getByRole('button', { name: 'Vyzkoušet klíč' }).click();
  await expect(page.locator('#ai-test')).toContainText('✓ Funguje. Claude odpověděl: Es funktioniert.');
});

test('AI: "null" in the answer from Claude is never shown (missing / extra words read naturally)', async ({ page }) => {
  await withAi(page, { key: 'sk-ant-test', auto: false }, () => claudeReply({ verdict: 'wrong', corrected: 'null',
    errors: [{ wrong: 'null', right: 'ist', explanation: 'Chybí sloveso.' }, { wrong: 'sehr', right: 'null', explanation: 'null' }, { wrong: 'null', right: 'null', explanation: 'null' }], summary: 'null' }));
  await loadCustom(page, [{ id: 's1', kind: 'sentence', cz: 'Je mi zima.', answer: ['Mir ist kalt.'], tag: 'x' }]);
  const card = page.locator('#stage .card');
  await card.locator('textarea').fill('Mir sehr kalt.');
  await card.getByRole('button', { name: 'Zkontrolovat' }).click();
  await card.getByRole('button', { name: 'Vysvětlit (AI)' }).click();
  const ai = card.locator('.ai');
  await expect(ai).toContainText('chybí: ist: Chybí sloveso.');
  await expect(ai).toContainText('sehr – navíc');
  await expect(ai).not.toContainText('null');
  await expect(ai.locator('li')).toHaveCount(2);
});
