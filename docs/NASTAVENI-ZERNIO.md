# Napojení přes Zernio (doporučeno, ~5 min)

Zernio (zernio.com, dřív Late) je API pro publikování na sítě. Stránku připojíš jedním
přihlášením přes Facebook — bez vlastní Meta aplikace a bez ručního tahání tokenu stránky.
Zdarma pro první 2 připojené účty, neomezeně příspěvků, plný přístup k API, bez karty.

1. **Registrace:** https://zernio.com → Sign up (Google nebo e-mail).
2. **Připojit Facebook:** v dashboardu Connect / Accounts → **Facebook** → přihlásit se
   jako Josef → povolit přístup a **vybrat stránku „Mariánky - víte, co se děje“**.
3. **API klíč:** Settings → API Keys → **Create key** (Read & write, Full access) → zkopírovat.
4. **GitHub secret:** https://github.com/veritasderman-rgb/marianky-fb/settings/secrets/actions
   → New repository secret → název `ZERNIO_API_KEY`, hodnota = klíč z kroku 3.

Hotovo. `scripts/publish-fb.js` pozná podle secretu, že má jít přes Zernio, a sám si najde
připojený Facebook účet. (Kdybys v Zerniu měl víc Facebook stránek, nastav v repu
Variables → `ZERNIO_ACCOUNT_ID` na ID té správné.)

Naplánované příspěvky pak uvidíš v kalendáři Zernia; Facebook je zveřejní v čase `publish_at`.

Klíč nevkládej do chatu ani do repa. Když ho zrušíš v Zerniu, publikace se zastaví.
Cesta přímo přes Graph API (vlastní Meta aplikace) zůstává jako záloha: `docs/NASTAVENI-FACEBOOK.md`.

## API v2

Skript volá Zernio API v2 (`https://api.zernio.com/v2`, klient `scripts/lib/zernio.js`). Klíč je
stejný jako pro v1, nic se nepřenastavuje. `npm run publish -- --verify` (nebo Action **Verify**)
ukáže připojené stránky se stavem `connected`. Zernio podporuje v1 do 7. 3. 2027, nové funkce
(například Instagram) dává už jen do v2.

