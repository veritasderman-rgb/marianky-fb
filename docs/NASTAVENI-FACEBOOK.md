# Napojení na Facebook (jednorázově, ~15 min)

Tohle udělá Josef sám — jde o jeho účet a přístupové údaje. Token nikdy nevkládej do chatu ani do repa.

## 1. Aplikace na developers.facebook.com

1. https://developers.facebook.com/apps → **Vytvořit aplikaci**.
2. Případ použití: **Správa všeho na stránce** (Manage everything on your Page) / typ *Business*.
3. Název třeba `Mariánky publikace`. Aplikace zůstane ve **vývojovém režimu** — stačí to,
   protože ji používá jen její admin (Josef). App Review není potřeba.

## 2. Token stránky

**Varianta A — rychlá (Graph API Explorer):**
1. https://developers.facebook.com/tools/explorer → vpravo vyber svou aplikaci.
2. *User or Page* → **Get User Access Token**, zaškrtni oprávnění:
   `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`,
   `pages_read_user_engagement`, `business_management` (jen pokud je stránka v Business portfoliu).
3. Prodluž ho na dlouhodobý: https://developers.facebook.com/tools/debug/accesstoken →
   vlož token → **Extend Access Token**.
4. V Exploreru s dlouhodobým tokenem spusť `GET me/accounts` → u stránky
   „Mariánky - víte, co se děje“ zkopíruj `access_token` (token stránky bez expirace)
   a `id` (`61597387016571`).
   Pozor: přestane platit při změně hesla k Facebooku nebo ztrátě role na stránce.

**Varianta B — odolnější (systémový uživatel):** Meta Business Suite → Nastavení firmy →
Uživatelé → Systémoví uživatelé → Přidat (role Admin) → Přiřadit aktiva: stránka (plná kontrola)
a aplikace → **Vygenerovat token** (bez expirace, oprávnění jako výše). Vyžaduje, aby stránka
byla v Business portfoliu.

## 3. GitHub Secrets

https://github.com/veritasderman-rgb/marianky-fb/settings/secrets/actions → **New repository secret**:

| Název | Hodnota |
|---|---|
| `FB_PAGE_ID` | `61597387016571` |
| `FB_PAGE_TOKEN` | token stránky z kroku 2 |

## 4. Zkouška

Actions → **FB · publikace schválených příspěvků** → *Run workflow* → zaškrtni
**Jen zkouška bez Facebooku**. Pak první skutečný příspěvek: merge PR s příspěvkem
v `posts/` a v Meta Business Suite → Plánovač uvidíš naplánovaný Reel.

## Kill switch

Settings → Secrets and variables → Actions → **Variables** → `FB_PAUSED` = `1`.
Publikace se zastaví, dokud proměnnou nesmažeš.
