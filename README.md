# Deutsch Up

Cvičebnice němčiny A2 → B1 jako offline webová aplikace (PWA). Běží na GitHub Pages:
**https://vlcekmat.github.io/deutsch-up/**

```
site/      vše, co se nasazuje: index.html, bank.js, sw.js, manifest, ikony, fonty
tools/     generátory bank.js a pomocné skripty (nenasazují se)
assets/    zdrojové SVG ikony
tests/     Playwright testy
```

## Instalace do telefonu

**iPhone (Safari):** otevři adresu výše v Safari → tlačítko Sdílet → **Přidat na plochu** → Přidat.
Aplikace se pak spouští z plochy na celou obrazovku.

**Android (Chrome):** otevři adresu v Chrome → nabídka ⋮ → **Instalovat aplikaci**
(nebo „Přidat na plochu“). Chrome často nabídne instalaci sám dole na obrazovce.

Po prvním otevření funguje aplikace i bez internetu. Postup se ukládá v zařízení (localStorage).

### Synchronizace mezi zařízeními
Na kartě **Já → Nastavení → Synchronizace mezi zařízeními**. Vytvoř si na GitHubu token
jen s oprávněním `gist` (odkaz „vytvořit token“ v aplikaci), vlož ho na každém zařízení a klepni na
**Připojit**. Postup se uloží do tajného gistu `deutsch-up-progress.json` a slučuje se (nic se nepřepisuje)
při spuštění, po každém bloku a při zavření aplikace. Token zůstává jen v daném prohlížeči.

**Exportovat / Importovat postup** v tomtéž místě funguje i bez tokenu – stáhne JSON zálohu a umí ji
zase načíst a sloučit.

## Co aplikace umí

- **Ovládání jako mobilní aplikace**: dole karty **Dnes · Kurz · Procvičit · Slovník · Já**. Dnes ukazuje jeden další krok
  (lekci dne) a opakování na dnes. Cvičení běží přes celou obrazovku, zavře se křížkem nebo tlačítkem Zpět telefonu.
- **Rozpracované cvičení se pamatuje**: po návratu do aplikace (do 30 minut) pokračuje přesně tam, kde jsi skončil;
  později ho nabídne karta Dnes („Dokončit“). Nic se neposouvá do strany ani na malém telefonu.

- **Kurz na 7 týdnů (49 dní)**: týden 1 = pády, předložky, minulé časy; týdny 2–7 = slovosled a spojky, vedlejší věty
  a Konjunktiv II, vztažné věty a zájmena, stupňování a pasivum, struktury B1, závěrečné opakování. Každá lekce má výklad,
  cvičení, slovíčka a poslech; 6. den týdne je opakování, 7. den test s delšími větami, C-testem a psaním.
- **Typy úkolů**: doplňování, výběr, skládání slov do věty, překlad celých (i dlouhých) vět z češtiny, diktát,
  poslech s otázkami (čte hlas zařízení), C-test, čtení, psaní s kontrolou zadání a vzorovým textem.
- **Vysvětlení chyb** (`site/js/diagnose.js`): pozná špatný pád členu, koncovku přídavného jména, slabý tvar silného
  slovesa, ge- u příčestí, předložku podle češtiny, množné číslo, rod, přehlásku, překlep i sloveso na špatném místě.
  Volitelně podrobné vysvětlení od Claude s vlastním API klíčem (Já → Nastavení → Oprava pomocí AI; „Vyzkoušet klíč“ ověří, že funguje).
- **Méně falešných chyb**: u slovíček uzná i jiný překlad, který zná slovník (večeře → das Abendbrot, se správným členem),
  poznámku „+ Dat.“ v odpovědi nevyžaduje, zum = zu dem, E-Mail = Email. U doplňování, překladu, diktátu i skládání vět
  jde klepnout na „Moje odpověď je taky správná“ – variantu si aplikace zapamatuje. S API klíčem se chybná odpověď
  automaticky ověří u Claude a uzná, pokud je taky správně (vypnout: Já → Nastavení → Oprava pomocí AI).
- **Opakování v rozestupech**: každý úkol se vrací po 1, 2, 4, 8, 16, 35, 70 dnech; opakování na dnes je na kartě Dnes.
- **Slovník** (karta Slovník, v cvičení lupa nahoře nebo klepnutí na slovo): 168 000 německých hesel z Wiktionary, hledání i podle tvaru
  (ging → gehen) a česky (pes → der Hund). Bez českého překladu ukáže anglický překlad a německý výklad.
  Slova jde přidat do **Mých slovíček**, která se procvičují s opakováním.
- **Rozšířit slovní zásobu** (Slovník → Moje slovíčka, nebo Procvičit → Nová slovíčka): návrhy nových slov podle úrovně
  (A1 / A2 / B1, od nejčastějších) a přidání vlastního slova – slovník doplní člen, množné číslo a tvary sloves, vlastní
  český význam má přednost. Slova z Mých slovíček se přimíchávají do lekcí a procvičování (1–3 na cvičení, nejdřív ta na řadě)
  v různých úlohách: překlad, význam, člen, množné číslo, Präteritum, Perfekt, 2. stupeň a doplnění do příkladové věty.
  Úkoly z kurzu, ve kterých tvoje slova jsou, dostanou přednost. Vypnout: Moje slovíčka → Používat moje slovíčka v lekcích.
- **Karta postavy** (karta Já): 13 dovedností s úrovní a XP, dosažená úroveň A1–B1 a další cíl. Dosažená úroveň už nespadne,
  ukazuje se, co máš za sebou (žádná procenta úspěšnosti); nezačaté dovednosti jsou schované v „Ještě tě čeká“.
- **Vzhled**: světlý / tmavý / podle systému a barva zvýraznění (Já → Nastavení → Vzhled).

## Přegenerování bank.js

```sh
node tools/gen_dekl.js && node tools/build.js     # nebo: npm run bank
```

`build.js` zapisuje rovnou do `site/bank.js`; obsah týdnů 2–7 je v `tools/course/w*.js` (pomocné funkce v
`tools/course/lib.js`, poslech v `tools/course/listen.js`) a do banky ho přidává `tools/build_course.js`.
`build_dict.js` pak sestaví slovník do `site/dict/<hash>/` (jen když existuje `tools/dict_src/`, jinak nechá stávající).

Zdroj slovníku (3,2 GB, není v gitu):

```sh
mkdir -p tools/dict_src
curl -L https://kaikki.org/dewiktionary/Deutsch/kaikki.org-dictionary-Deutsch.jsonl -o tools/dict_src/de.jsonl
curl -L https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/de/de_50k.txt -o tools/dict_src/de_50k.txt
npm run dict:extract && npm run bank
```

Slovníková data se cachují zvlášť (`du-dict-v1`) a přežijí aktualizace aplikace; precachuje se jen `dict/version.json`.

### Nahrávky pro poslech

Diktáty, poslechy, vzorové věty a příklady ve výkladu jsou předem nahrané (`site/audio/*.m4a`) hlasy Piper
**Kerstin** (ženský) a **Thorsten** (mužský), obojí trénované na datech CC0. iPhone totiž webovým aplikacím dává jen
některé hlasy zařízení. Po změně obsahu kurzu (macOS, kvůli `afconvert`):

```sh
python3 -m venv tools/tts/venv && tools/tts/venv/bin/pip install piper-tts
cd tools/tts && for v in kerstin/medium/de_DE-kerstin-medium thorsten/high/de_DE-thorsten-high; do for e in onnx onnx.json; do
  curl -LO "https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/$v.$e"; done; done; cd ../..
npm run bank && node tools/build_audio.js     # nahraje jen nové texty, nepoužité smaže
```

Nahrávky mají vlastní cache (`du-audio-v1`), precachuje se jen `audio/index.json`.

Další jednorázové skripty: `npm run icons` (PNG ikony z `assets/*.svg`), `npm run fonts`
(stáhne fonty do `site/fonts/`).

## Nasazení a aktualizace

- Každý push do `main` spustí `.github/workflows/deploy.yml`: `tools/stamp.js` vepíše do `site/sw.js`
  hash commitu a seznam všech souborů ke cache, složka `site/` se nahraje a nasadí na Pages.
- Díky hashi má každé nasazení novou cache; stará se při aktivaci smaže. Verzi není potřeba zvyšovat ručně.
- Otevřená aplikace si novou verzi stáhne na pozadí (i při návratu do aplikace) a ukáže lištu
  **„Je k dispozici nová verze“** – po klepnutí na **Obnovit** se přepne na novou verzi.

## Lokální vývoj a testy

```sh
npm install && npx playwright install chromium
npm run serve        # http://localhost:4173/deutsch-up/ (stejná podcesta jako na Pages)
npm test             # offline, fonty/ikony z cache, postup, export/import, sync, instalovatelnost, aktualizace
LIVE_URL=https://vlcekmat.github.io/deutsch-up/ npx playwright test live   # kontrola nasazené verze
```
