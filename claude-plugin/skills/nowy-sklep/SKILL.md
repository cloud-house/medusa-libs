---
name: nowy-sklep
description: Use when starting a new online shop for a client on the cloud-house kit (Medusa 2 + Next.js) - questions to ask the client, where each answer goes in the shop-starter template, and the commands from an empty folder to a running, tested shop; also how to pull later starter fixes.
---

# Nowy sklep

Nowy sklep powstaje z prywatnego repo-szablonu `cloud-house/shop-starter`. Zmieniasz kilka plików z ustawieniami i danymi; kodu i testów **nie edytujesz**. Szczegóły działania sklepu opisuje README startera – ten skill mówi, co i w jakiej kolejności zrobić.

Zasady:

- Pliki `.env` nigdy nie trafiają do repo. Kluczy usług zewnętrznych (Stripe, Resend, Fakturownia, Furgonetka, GTM) nie wymyślasz i nie przenosisz z innych sklepów – wpisuje je właściciel.
- Nigdy nie wypychasz niczego do repo startera.
- Test, który nie przechodzi po zmianie danych, to sygnał, że dane łamią regułę (przeczytaj komunikat) albo że w starterze jest luka. Nie przerabiaj testu – zgłoś lukę.

## 1. Pytania do klienta

Zbierz odpowiedzi, zanim zaczniesz. „Gdzie” to plik w repo sklepu; `shop-config` = `packages/shop-config/src`.

| Pytanie | Gdzie trafia odpowiedź |
| --- | --- |
| Nazwa sklepu i krótki podtytuł (np. branża) | `shop-config/index.ts`: `SHOP.name`, `SHOP.tagline` |
| Przedrostki: logów (`[Nazwa]`), ciasteczek (małe litery i cyfry), numerów dokumentów (wielkie litery) | `SHOP.logPrefix`, `SHOP.cookiePrefix`, `SHOP.numberPrefix` – po starcie sprzedaży nie zmieniaj przedrostka ciasteczek |
| Kolory marki (akcent, akcent po najechaniu – ciemniejszy, tekst, tło sekcji, szary), czcionka | `BRAND_COLORS` w `shop-config/index.ts` **i** te same wartości w `apps/storefront/src/styles/tokens.css` |
| Logo i zdjęcia | pliki w `apps/backend/static/sample/` (patrz krok 4); logo w nagłówku to nazwa sklepu tekstem |
| Domena i nadawca maili | `SITE_URL` i `EMAIL_FROM` na produkcji; do tego czasu zapisz je w notatce sklepu |
| Dane sprzedawcy: firma, NIP, adres | `apps/backend/.env`: `SELLER_*` |
| E-mail, telefon, godziny kontaktu | `SHOP_EMAIL`, `SHOP_PHONE`, `SHOP_HOURS` |
| Adres magazynu (skąd wychodzą paczki), godziny odbioru | `WAREHOUSE_*`, `FURGONETKA_PICKUP_*` |
| Adres zwrotów, jeśli inny niż firmy | panel: **Settings › Sklep** po seedzie |
| Dni na zwrot (min. 14) | `STORE_SETTINGS_DEFAULTS.returnDays`; `RETURN_DAYS` w `.env` zostaw puste |
| Próg darmowej dostawy | `SHOP.freeShippingThreshold` |
| Ceny dostaw | `SAMPLE_DELIVERY_PRICES` w `shop-config/sample.ts` |
| Którzy kurierzy i paczkomaty? Towary niestandardowe? | stałe: kurier DPD i paczkomat InPost. Inni przewoźnicy albo gabaryty to praca programistyczna – powiedz to od razu |
| Płatności: karta, BLIK, Przelewy24 (Stripe)? Płatność przy odbiorze? Czy klient ma konto Stripe? | klucze wpisuje właściciel (`.env`); inny operator i płatność przy odbiorze to praca programistyczna |
| Faktury (Fakturownia) i KSeF – co mówi księgowy? | `FAKTUROWNIA_*`; bez odpowiedzi zostaw `FAKTUROWNIA_KSEF=off` |
| Rynek i waluta | starter jest dla Polski (PLN, VAT 23%, po polsku); inne rynki to praca programistyczna |
| Kategorie, które w menu; marka; produkty: opcje, ceny wariantów, promocje, stany; kod powitalny | `shop-config/sample.ts` |
| Strona główna: nagłówek, bloki i ich kolejność, teksty; stopka (podtytuł, linki „Sklep” – np. bez „Marek”, formularz newslettera); 1–2 artykuły | `SAMPLE_HOME`, `SAMPLE_FOOTER`, `SAMPLE_ARTICLES` |
| Analityka i marketing (GTM/GA4/Meta) | `NEXT_PUBLIC_GTM_ID`; bez niego usuń sekcje o analityce w tekstach prawnych |
| Newsletter | bez `NEWSLETTER_*` formularz zapisuje adresy w Medusie – sekcja w tekstach prawnych zostaje. Bez formularzy na stronach: usuń blok `newsletter` z `SAMPLE_HOME` i ustaw `SAMPLE_FOOTER.newsletter.enabled: false`. Kasa nadal ma zgodę na newsletter (wyłączenie to praca programistyczna), więc sekcję w tekstach zostaw |
| Kto prowadzi panel, kto weryfikuje teksty prawne | lista czynności właściciela (krok 10) |

Większe katalogi klient wprowadza w panelu; `sample.ts` trzyma mały zestaw, z którego korzystają seed i testy.

## 2. Wymagania i repozytorium

Node 24, pnpm 11 (`corepack enable`), Docker, token GitHub z `read:packages`. Świeże logowanie `gh` nie ma tego zakresu – właściciel dodaje go raz: `gh auth refresh -h github.com -s read:packages`. Potem:

```sh
export NODE_AUTH_TOKEN=$(gh auth token)
grep -q 'npm.pkg.github.com/:_authToken' ~/.npmrc || echo '//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}' >> ~/.npmrc
```

Repo sklepu to **klon z historią** (nie „Use this template” – inaczej poprawek startera nie wciągniesz przez `git merge`):

```sh
git clone https://github.com/cloud-house/shop-starter.git nazwa-sklepu
cd nazwa-sklepu
git remote rename origin starter
git remote set-url --push starter DISABLED
gh repo create <organizacja>/nazwa-sklepu --private --source . --remote origin --push
```

Utworzenie repo na GitHubie to decyzja właściciela. **Sklep tylko lokalny:** sklonuj z GitHuba albo z lokalnej kopii startera (`git clone /ścieżka/do/shop-starter nazwa-sklepu`), zrób dwie komendy `git remote …` i pomiń `gh repo create`.

## 3. Ustawienia sklepu

Edytuj `packages/shop-config/src/index.ts` (`SHOP`, `BRAND_COLORS`, `STORE_SETTINGS_DEFAULTS`) i `apps/storefront/src/styles/tokens.css` (te same pięć kolorów, w tym `accent-hover`; test pilnuje zgodności). Zostaw ścieżki `STOREFRONT_PATHS`. Możesz też zmienić tytuł README sklepu.

## 4. Dane startowe

Edytuj `packages/shop-config/src/sample.ts` **przed pierwszym seedem** (seed dodaje tylko brakujące rzeczy). Reguły, które sprawdzają testy:

- produkt **bez opcji i bez promocji**: jego cena plus dostawa kurierem poniżej progu darmowej dostawy, a stan co najmniej `ceil(próg / cena) + 10`;
- produkt **z opcjami** (pierwsza opcja ma co najmniej dwie wartości); jego kategorię umieść w `SAMPLE_MENU`;
- produkt **w promocji bez opcji** (`salePrice` niższe niż `price`);
- unikalne handle i SKU; każdy produkt w istniejącej kategorii; co najmniej jeden artykuł z unikalnym adresem;
- `variants` zmienia cenę wybranych kombinacji; kombinacja może pasować tylko do jednego wpisu; wariant z własną ceną jest w promocji tylko z własnym `salePrice`;
- strona główna: `hero` pierwszy i jeden, typy bloków bez powtórzeń; pasek zaufania 2–4 pozycje; kafle kategorii = `SAMPLE_MENU` (2–6, gdy jest blok `categoryTiles`); dni na zwrot i próg pisz jako `{dni-zwrotu}` i `{prog-darmowej-dostawy}`; zbyt długie teksty zgłosi test `sample-home`.

Zdjęcia: `apps/backend/static/sample/<handle>.png` dla produktu (bez pliku – `placeholder.png`), `hero.png`, `artykul-1.png`, `artykul-2.png`.

## 5. Pliki `.env`

```sh
cp .env.example .env
cp apps/backend/.env.example apps/backend/.env
cp apps/storefront/.env.example apps/storefront/.env
```

**Każdy sklep ma własny projekt Docker, bucket i porty – także pierwszy na tym komputerze.** `COMPOSE_PROJECT_NAME` i `MINIO_BUCKET` ustaw na nazwę sklepu: z domyślnym `sklep` nowy sklep przejąłby bazę i pliki startera albo innego sklepu. Zajęte nazwy i dane pokażą (także dla zatrzymanych sklepów):

```sh
docker compose ls -a
docker volume ls --format '{{.Name}}' | grep _postgres-data
lsof -nP -iTCP -sTCP:LISTEN
```

Porty wybierz takie, których nie używa żaden sklep na tym komputerze (także zatrzymany – zajrzyj do ich `.env`), poniżej 49152. Domyślne porty możesz zostawić tylko, gdy nie ma tu innego sklepu ani startera.

| Plik | Zmień |
| --- | --- |
| `.env` | `COMPOSE_PROJECT_NAME`, `POSTGRES_PORT`, `REDIS_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT`, `MINIO_BUCKET`, `BACKEND_PORT`, `STOREFRONT_PORT`, `E2E_DB_NAME` (kończy się na `_e2e`), `E2E_BACKEND_PORT`, `E2E_STOREFRONT_PORT` |
| `apps/backend/.env` | `DATABASE_URL`, `REDIS_URL`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, `S3_FILE_URL`, `S3_BUCKET`, `S3_ENDPOINT`, `STOREFRONT_URL` |
| `apps/storefront/.env` | `MEDUSA_BACKEND_URL`, `SITE_URL`, `NEXT_PUBLIC_ADMIN_ORIGIN` |

Nie zmieniaj `apps/backend/.env.test`. Uzupełnij dane sprzedawcy, kontakt i magazyn **przed pierwszym seedem** – `SHOP_*`, `SELLER_*` i `RETURN_DAYS` trafiają do ustawień sklepu tylko raz; później zmieniasz je w panelu (**Settings › Sklep**). Dla sklepu lokalnego zostaw sekrety `dev-only-…`; na produkcji muszą być nowe.

## 6. Instalacja, baza, seed

```sh
pnpm install
pnpm infra:up
pnpm --filter shop-config build
pnpm --filter backend exec medusa db:migrate
pnpm --filter backend seed
pnpm -s --filter backend publishable-key | grep '^MEDUSA_PUBLISHABLE_KEY='
```

Wartość z ostatniej linii wpisz w `MEDUSA_PUBLISHABLE_KEY` w `apps/storefront/.env`. Po każdej zmianie w `shop-config` zbuduj go ponownie.

Zmieniłeś `sample.ts` po seedzie i sklep nie ma jeszcze prawdziwych danych? `docker compose down -v` **w katalogu tego sklepu**, potem od `pnpm infra:up`. Komenda kasuje bazę i pliki projektu `COMPOSE_PROJECT_NAME`, więc najpierw upewnij się, że ta nazwa należy tylko do tego sklepu (nie `sklep`). Gdy są prawdziwe dane, zmieniaj w panelu.

## 7. Uruchomienie i testy

```sh
pnpm dev
```

Sklep przez pierwsze sekundy może odpowiadać błędem – poczekaj, aż backend odpowie na `/health`. Backend z panelem pod `/app` na `BACKEND_PORT` (konto: `ADMIN_EMAIL` / `ADMIN_PASSWORD`), sklep na `STOREFRONT_PORT`.

```sh
pnpm --filter storefront exec playwright install chromium
pnpm lint
pnpm typecheck
SITE_URL=http://localhost:3000 pnpm build
pnpm test
pnpm test:e2e
```

(`SITE_URL` z portem tego sklepu.) Nie uruchamiaj `pnpm build` ani testów E2E przy działającym `pnpm dev`. E2E zakładają własną bazę `E2E_DB_NAME` i same budują sklep. `pnpm lint` po edycji danych może wymagać `pnpm format`.

## 8. Przegląd w przeglądarce

Strona główna, kategoria z menu (także w wąskim oknie), produkt z opcjami (cena zmienia się z wariantem), produkt w promocji, koszyk z kodem powitalnym, kasa z płatnością testową i potwierdzenie, `/poradnik`, `/regulamin`, `/dostawa-i-zwroty`, `/zwrot`, ikona karty i `/opengraph-image`. Szukaj resztek startera: „Mój Sklep”, przykładowych produktów, starych cen i liczby dni.

## 9. Teksty prawne

Przejdź `docs/prawo.md`: ustawienia w panelu, sekcje opcjonalne, miejsca `[uzupełnij: …]`, pytania do prawnika. Teksty są wzorami – do czasu weryfikacji prawnika zostaje dopisek „Wzór – do uzupełnienia”. Nie usuwaj go sam. Zmiany z panelu żyją tylko w bazie tego sklepu: nie ma ich w repo, a po świeżej bazie (także produkcyjnej) trzeba je zrobić ponownie – ostateczne teksty wprowadzaj od razu w panelu produkcyjnym.

## 10. Przed produkcją – czynności właściciela

- Hosting backendu, storefrontu, Postgresa, Redisa i bucketa na zdjęcia; domena i HTTPS.
- Nowe sekrety (`JWT_SECRET`, `COOKIE_SECRET`, `REVALIDATE_SECRET`, `CONTENT_PREVIEW_SECRET`, `STOREFRONT_API_SECRET`), `SITE_INDEXABLE=true`, `MEDIA_URL`, `TRUSTED_PROXY_HOPS`; **bez** `ALLOW_TEST_PAYMENT`.
- Konta i klucze: Stripe (i webhook), Resend z domeną nadawcy, Fakturownia, Furgonetka, GTM, token mapy InPost.
- Dostęp nowego repo do pakietów `@cloud-house` albo sekret `PACKAGES_TOKEN` (README, „CI”).
- Weryfikacja tekstów prawnych, prawdziwe zdjęcia i treści, produkty i stany, zamówienie próbne z prawdziwą płatnością i zwrotem.
- `start` backendu w trybie produkcyjnym nie czyta głównego `.env`: port ustawia `PORT`.

## 11. Poprawki startera później

```sh
git fetch starter
git merge starter/main
```

Konflikty zwykle w `sample.ts`, `shop-config/index.ts` i `tokens.css`: zachowaj dane sklepu, przyjmij nowe pola startera (przeczytaj, co dodał). Potem `pnpm install` i pełny zestaw testów.

Przy dziwnych objawach (testy, cache, pnpm, rejestr pakietów) zajrzyj do skilla `pulapki-medusa-next`.
