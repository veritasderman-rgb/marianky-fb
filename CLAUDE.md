# marianky-fb

Animovaná videa a publikace pro FB stránku **„Mariánky – víte, co se děje“**
(https://www.facebook.com/profile.php?id=61597387016571). Obsah stránky vychází ze
zpravy.lepsiml.cz (zprávy z radnice, usnesení rady a zastupitelstva, akce ve městě)
a z témat, která zadá Josef.

## Jak to funguje

1. **Video**: scénář `social/reels/scripts/<slug>.json` → render → `assets/social/reels/<slug>.mp4`.
   Motor je převzatý z HSPA Monitoru (github.com/veritasderman-rgb/hspa, `05_M1_Starter/social/reels`).
   Průvodce videí je **Pepa** (kreslený avatar Josefa Pavlovice) — `social/reels/characters/kompik.js`
   (soubor i funkce se jmenují po Kompíkovi kvůli kompatibilitě s HSPA). Modelový list: `npm run maskot`
   → `assets/brand/pepa-list.png`.
2. **Příspěvek**: `posts/<YYYY-MM-DD>-<slug>.json` (formát níže).
3. **Schválení**: pull request → Josef zkontroluje video a text → **merge do main = schváleno**.
4. **Publikace**: Action `publish.yml` pošle nové příspěvky na stránku jako naplánované
   (zveřejní se v čase `publish_at`) a zapíše `fb.id` zpět. Cesta podle secretu:
   `ZERNIO_API_KEY` → přes Zernio (doporučeno, `docs/NASTAVENI-ZERNIO.md`),
   jinak `FB_PAGE_ID` + `FB_PAGE_TOKEN` → přímo Graph API (`docs/NASTAVENI-FACEBOOK.md`).
   Kill switch: repo Variables → `FB_PAUSED = 1`.

Nikdy nemerguj vlastní PR. Do `main` jde jen to, co Josef schválil.

## Příspěvek `posts/*.json`

```json
{
  "type": "reel",
  "publish_at": "2026-12-10T18:00:00+01:00",
  "video": "assets/social/reels/prameny-dotace-jimani-2027.mp4",
  "text": "Popisek příspěvku… \n\nSledujte nás, ať to víte jako první. …",
  "link": "https://zpravy.lepsiml.cz/zpravy/…",
  "is_ai_generated": true,
  "approved_by": "Josef Pavlovic"
}
```

`type`: `reel` (video 9:16, 3–90 s) · `photo` (`image`) · `text` (jen text, volitelně `link`).
Časové pásmo v `publish_at` povinné (zima `+01:00`, léto `+02:00`). Graph API dovolí plánovat
10 min až ~29 dní dopředu; vzdálenější příspěvek počká na pozdější běh.

## Video — postup

```bash
npm ci
npm run reels:check                                   # validace scénářů
node social/reels/render.js <slug> --sheet --out out  # kontaktní arch (podívej se na něj)
node social/reels/render.js <slug> --fit-voice        # délky beatů podle nahraných hlasů
node social/reels/render.js <slug>                    # MP4 + plakát → assets/social/reels/
node scripts/check-facts.js                           # citace faktů proti článkům na webu
```

Formát scénáře, beaty, dramaturgie a výroba hlasů přes ElevenLabs jsou stejné jako v HSPA
(skill `animovane-prispevky` v repu hspa: `references/scenar.md`, `dramaturgie.md`, `hlasy.md`).
Rozdíly: postava je Pepa, `article` je URL článku na zpravy.lepsiml.cz, koncová karta
odkazuje na zpravy.lepsiml.cz, Florence se nepoužívá.

## Karty a kinetické texty (bez Pepy)

- **Karta k foto-příspěvku**: `social/cards/<slug>.json` → `node scripts/card.js <slug>` →
  `assets/social/cards/<slug>.png` (1080×1350). Přetečení textu skript odmítne.
- **Kinetický text** (video bez Pepy a bez hlasu, jen text a hudba): `social/kinetic/<slug>.json` →
  `node scripts/kinetic.js <slug> --sheet` (arch) → `node scripts/kinetic.js <slug>` (MP4 + plakát).
- Stejné červené linie: každé číslo stojí ve zdroji uvedeném v `source` a v popisku.

## Brand

- Barvy jako lepsiml.cz: krémová `#FAF8F3`, černá `#111111`, tyrkysová `#00B2A8`; logo **ML!**.
  Aktivní téma je v `social/brand.json` (karty a kinetické texty), animace s Pepou berou barvy
  z `social/reels/lib/palette.js`. Další varianty jsou v `THEMES` ve `scripts/card.js`.
- Každý post končí výzvou ke sledování a odkazem na týdenní newsletter `zpravy.lepsiml.cz/odber`.

## Výměna naplánovaného postu

Post s `fb.id` a `"replace": true` publikace přes Zernio nahradí:
nejdřív pošle novou verzi a teprve potom smaže starou (id zapíše do `replaced`; když smazání selže, uloží ho do `delete_pending` a zkusí to při dalším běhu). Post, který už vyšel nebo vychází do 10 minut,
nechá být.

## Červené linie

- **Žádné číslo z paměti.** Každé číslo ve videu i v popisku stojí v článku; `facts[].quote`
  je doslovná věta z článku (hlídá `scripts/check-facts.js` v PR).
- **Obraz nesmí klamat.** Postavičky × `per` ±10 % od hodnoty (validátor), `footnote` říká, co je postavička.
- **Fakta, ne útoky.** Popisujeme, co radnice rozhodla, kolik to stojí a odkud je zdroj.
  Žádné nadávky, posměšky, hodnocení konkrétních lidí ani nedoložené domněnky.
- **Žádné karikatury jiných skutečných osob.** Pepa je avatar Josefa na jeho přání; ostatní
  postavičky jsou role (senior, úředník…), ne konkrétní lidé.
- **AI transparentně, ale bez křiku.** Popisky příspěvků AI štítek nenesou (Josef nechce řádky typu
  „Text: AI · zkontroloval člověk“). Texty před zveřejněním schvaluje člověk (`approved_by`) a redakce za ně
  odpovídá, na tom stojí výjimka z označování textu podle AI Actu čl. 50 odst. 4. Videa dál nesou
  `is_ai_generated: true` (štítek Mety) a nenápadný kredit na koncové kartě („Animace: AI“, u Pepy i kredit hlasu).
  Realistické AI video skutečného člověka (deepfake) se musí označit vždy, viditelně v obraze.
- **Žádné tokeny v repu.** `ZERNIO_API_KEY`, `FB_PAGE_TOKEN` a `FB_PAGE_ID` jsou jen v GitHub Secrets.
