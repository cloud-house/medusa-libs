# Medusa: budowa pluginu

## Migracje po przejściu na plugin wykonują się drugi raz
Słowa: migration, `Migration2026...`, `mikro_orm_migrations`, nazwa klasy, `db:migrate`

- **Objaw:** po przeniesieniu modułu do pluginu `medusa db:migrate` próbuje utworzyć istniejące tabele albo je usuwa.
- **Przyczyna:** Medusa uznaje migrację za wykonaną po nazwie klasy; inna nazwa = nowa migracja.
- **Rozwiązanie:** zachowaj nazwy klas migracji, klucz modułu i nazwy tabel. Zanim wydasz plugin dla działającego sklepu, uruchom `db:migrate` na kopii bazy i sprawdź, że nic się nie wykonuje i nic nie znika.

## Panel admina pluginu importuje kod hosta
Słowa: `src/admin`, tsconfig admin, import serwera, typy

- **Objaw:** build panelu pluginu pada na imporcie modułów serwera albo helperów sklepu.
- **Przyczyna:** `tsconfig` panelu jest ścisły i nie widzi kodu serwera; plugin nie może zależeć od plików hosta.
- **Rozwiązanie:** typy wspólne trzymaj w plikach-liściach bez zależności serwerowych; kod klienta API wchodzi do pluginu. Zależności panelu (React, `@tanstack/react-query`, `react-router-dom`) mają być rozwiązywalne z korzenia (zob. hoisting w `pnpm-monorepo.md`).

## Opcje pluginu a moduły pluginu
Słowa: `plugins[].options`, `moduleOptions`, `getOptions`, `configModule.plugins`, `.medusa/server/src/modules`

- **Objaw:** nie wiadomo, jak trasa, middleware albo strona panelu pluginu ma odczytać `options` z `plugins: [{ resolve, options }]` w `medusa-config.ts`; kusi czytanie `configModule.plugins` po nazwie pakietu.
- **Przyczyna:** Medusa 2.21 (`getResolvedPlugins` w `@medusajs/utils`) rejestruje każdy katalog z `.medusa/server/src/modules/*` pluginu jako moduł z `options: plugin.options`, a `mergePluginModules` dokleja je do `configModule.modules`. Serwis modułu dostaje te opcje jako drugi argument konstruktora (tak samo jak `moduleOptions` w `moduleIntegrationTestRunner`). Trasy dostają tylko `req.scope`.
- **Rozwiązanie:** serwis modułu w konstruktorze `(container, options)` zapisuje opcje z domyślnymi i wystawia `getOptions()`; trasy i middleware biorą je przez `req.scope.resolve(MODULE).getOptions()`, panel przez własną trasę admina. Fallback z `configModule.plugins` nie jest potrzebny. Dwa warunki: w `exports` pakietu musi być `"./.medusa/server/src/modules/*"` (bez tego `Cannot find module '<plugin>/.medusa/server/src/modules/<nazwa>'`), a sklep nie może mieć tego samego modułu w `modules` (wpis sklepu wygrywa i opcje pluginu przepadają). Middleware z walidatorem zależnym od opcji: zbuduj schemat w funkcji middleware (`validateAndTransformBody(schema)(req, res, next)`), bo `defineMiddlewares` to statyczna konfiguracja bez dostępu do kontenera.

## `code` w `MedusaError` znika dla części typów
Słowa: `DUPLICATE_ERROR`, `invalid_request_error`, `CONFLICT`, `DB_ERROR`, kod błędu, 422

- **Objaw:** `throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, msg, 'newsletter_already_subscribed')` daje 422, ale w odpowiedzi `code: 'invalid_request_error'`.
- **Przyczyna:** handler błędów Medusy (`getHttpResponseFromError` w `@medusajs/framework/http`) nadpisuje `code` dla `DUPLICATE_ERROR`, `CONFLICT` i `DB_ERROR`; dla `UNAUTHORIZED`, `NOT_FOUND`, `INVALID_DATA`, `NOT_ALLOWED` zostawia trzeci argument.
- **Rozwiązanie:** dla tych typów odpowiedz wprost: `res.status(422).json({ type: 'duplicate_error', code, message })`. Asercja na `code` w teście HTTP.

## Dekoratory Medusy a Biome
Słowa: `@MedusaContext`, `unsafeParameterDecoratorsEnabled`, biome

- **Objaw:** Biome zgłasza błąd parsowania na `@MedusaContext()` w parametrach serwisu.
- **Przyczyna:** parser Biome domyślnie nie przyjmuje dekoratorów parametrów.
- **Rozwiązanie:** `javascript.parser.unsafeParameterDecoratorsEnabled: true` w `biome.json`. Nie używaj `biome --unsafe` - przepisuje cudzysłowy w kluczach i psuje kod.

## Konfiguracja modułu Notification podmienia domyślny
Słowa: notification, `notification-local`, `feed`, Resend

- **Objaw:** po skonfigurowaniu własnego providera powiadomień przestaje działać import/eksport w panelu.
- **Przyczyna:** jawna konfiguracja Notification zastępuje domyślną; kanał `feed` używany przez panel traci providera.
- **Rozwiązanie:** zostaw `notification-local` na kanale `feed`. Resend SDK zwraca `{ error }` zamiast rzucać wyjątek, więc sprawdzaj wynik. Ponowna próba po `failure` dostaje nowe id powiadomienia (daj `Idempotency-Key`). React musi być zależnością uruchomieniową backendu, jeśli szablony e-mail są komponentami.

## Wersja Medusy i zakresy peer
Słowa: `peerDependencies`, `~2.21`, catalog, upgrade

- **Objaw:** plugin instaluje drugą kopię `@medusajs/framework` albo wymusza niezgodną wersję; w opublikowanym `package.json` zostaje `catalog:`.
- **Przyczyna:** wersje Medusy rozjechane między pakietami albo peerDependencies z dokładną wersją.
- **Rozwiązanie:** jedno miejsce prawdy (catalog pnpm), peery `~x.y.z`, devDependencies dokładne. Przed publikacją sprawdź `npm pack --dry-run` (brak `catalog:` i `workspace:`, jest build).

## Pozostałe drobiazgi backendu
Słowa: multer, `variant.images`, handle, polskie litery, ES2021

- Upload plików w trasie admina wymaga dodania `multer` do zależności backendu.
- `variant.images` w Medusie 2.21 zawiera też zdjęcia produktu niepowiązane z żadnym wariantem.
- Handle'e Medusy mogą zawierać polskie litery (w URL-ach są kodowane), więc porównuj po zdekodowaniu.
- Cel kompilacji backendu bywa ES2021 (brak `Array.prototype.at()`).
- Odczyt `items.quantity` w admin order read nie działa, użyj `items.detail.quantity`. Zwrot: przekaż `location_id`, bo bez niego przyjęcie w panelu się psuje; własny limit ilości liczy wysłane minus zażądane, przyjęte i odrzucone.

## `medusa plugin:build` pada bez katalogu `src/admin`
Słowa: `plugin:build`, `src/admin`, ENOENT, `.gitkeep`, plugin bez panelu

- **Objaw:** `medusa plugin:build` kończy się błędem ENOENT w pluginie, który nie ma żadnego interfejsu admina. Kolejny drobiazg: puszczenie wyjścia buildu przez `| head` zawiesza proces (EPIPE; zaobserwowane przy budowie newslettera).
- **Przyczyna:** build zawsze uruchamia bundler panelu i oczekuje katalogu `src/admin` (źródło: praca nad `@cloud-house/medusa-newsletter` i `@cloud-house/medusa-omnibus`; kod bundlera nie czytany).
- **Rozwiązanie:** pusty `src/admin/.gitkeep` wystarcza; w wyniku jest pusty `admin/index.js`, a wpis `./admin` w `exports` zostaje dla zgodności. Nie obcinaj wyjścia buildu.

## Sklep nie znajduje modułu pluginu (`exports`)
Słowa: `Cannot find module`, `.medusa/server/src/modules`, `exports`, `package.json`

- **Objaw:** po dodaniu pluginu do `plugins` start kończy się `Cannot find module '<plugin>/.medusa/server/src/modules/<nazwa>'`.
- **Przyczyna:** Medusa rozwiązuje moduły pluginu po specyfikatorze `<plugin>/.medusa/server/src/modules/<nazwa>`, a mapa `exports` w `package.json` pluginu go nie zawiera (sprawdzone usunięciem wpisu w newsletterze: wszystkie testy HTTP padły).
- **Rozwiązanie:** w `exports` jest `"./.medusa/server/src/modules/*": "./.medusa/server/src/modules/*/index.js"` (szablon pluginu Medusy ma go razem z `"./modules/*"`). Nie usuwaj go przy porządkowaniu mapy.

## Wydzielenie modułu ze sklepu: migracje, snapshot, dowód na kopii bazy
Słowa: `createdb -T`, `pg_dump`, "Skipped. Database is up-to-date", `.snapshot-<moduł>.json`, `db:generate`, `mikro_orm_migrations`

- **Objaw:** niepewność, czy sklep z danymi po przejściu na plugin nie wykona migracji drugi raz ani niczego nie skasuje; tabela w bazie deweloperskiej bywa pusta, więc liczba wierszy niczego nie dowodzi.
- **Przyczyna:** migracja jest rozpoznawana po nazwie klasy, a moduł po kluczu (zob. wpis o migracjach wyżej); plik `.snapshot-<moduł>.json` służy tylko `db:generate`, więc jego brak w paczce nie psuje `db:migrate`, ale zepsuje kolejną generację migracji (źródło: `medusa plugin:build` nie kopiuje `migrations/.snapshot-*.json`, więc oba pakiety 0.1.0, newsletter i omnibus, wyszły bez snapshotu; konsumenci go nie potrzebują, liczy się tylko przy `db:generate` wewnątrz pluginu).
- **Rozwiązanie:** przenieś model, plik migracji, nazwy klas i klucz modułu bajt w bajt (`diff` pusty) razem ze `.snapshot-<moduł>.json` (w repozytorium pluginu; build go nie dołączy do paczki, nie naprawiaj tego przy okazji). Dowód: kopia bazy (`createdb -T baza kopia`, a gdy brak hasła: `create database kopia template baza` przez psql), `medusa db:migrate` na kopii, w wyniku dla modułu „Skipped. Database is up-to-date for module.”, liczba wierszy `mikro_orm_migrations` przed i po jednakowa, liczba wierszy tabeli modułu bez zmian. Kopię usuń; prawdziwej bazy nie migruj.

## Pusty `undefined` w nadpisaniu tekstu kasuje domyślny tekst
Słowa: `resolveMessages`, `messages`, spread, `undefined`, słownik

- **Objaw:** `messages: { alreadySubscribed: undefined }` (np. z niedokończonej konfiguracji) zostawia w odpowiedzi brak tekstu zamiast tekstu domyślnego.
- **Przyczyna:** `{ ...słownik, ...nadpisania }` kopiuje też klucze o wartości `undefined`. Wystąpiło w `@cloud-house/medusa-newsletter@0.1.0`; w omnibusie poprawione (`withoutUndefined`).
- **Rozwiązanie:** przed scaleniem odfiltruj klucze `undefined` i dodaj test „ignores undefined overrides” dla `resolveMessages` i `resolveOptions`.

## Trasa sklepu w tej samej ścieżce co trasa pluginu
Słowa: `src/api/store/.../route.ts`, plugin, ta sama ścieżka, nadpisanie trasy, `storeRoute`, `next()`

- **Objaw:** plugin ma `GET /store/brands`, sklep ma własny `src/api/store/brands/route.ts`; niepewność, kto odpowiada (w `test-shop` odpowiedział sklep: `{"from":"project"}`, bez błędu przy starcie).
- **Przyczyna:** `RoutesLoader.registerRoute` zapisuje trasy w mapie `ścieżka -> metoda`, a `ApiLoader` skanuje katalogi źródeł po kolei (pluginy, na końcu projekt), więc późniejsza trasa zastępuje wcześniejszą (źródło: `@medusajs/framework` 2.21.2, `dist/http/routes-loader.js` i `router.js`; sprawdzone w `test-shop` z trasą projektu obok pluginu).
- **Rozwiązanie:** sklep nadpisuje trasę pluginu zwykłym plikiem trasy, bez opcji. Plugin, który ma być wyłączalny, wysyła plik trasy, a jego handler przy wyłączeniu wywołuje `next()` (handler trasy dostaje `next`; odpowiedź jest taka jak dla nieznanej ścieżki, 404). Samą logikę eksportuj osobno (`brandsStoreRoute`), żeby sklep mógł ją podpiąć w swoim pliku trasy bez bramki opcji. Nie można „nie rejestrować” trasy z pliku warunkowo: pliki `route.ts` ładuje skaner katalogów, bez pytania o opcje.

## Opcje pluginu nie docierają do subskrybentów, workflow i tras
Słowa: `plugins[].options`, subscriber, workflow, `req.scope`, moduł-trzymacz, `getOptions`

- **Objaw:** plugin ma opcje (`paths`, `locale`, haki), ale kod spoza modułu widzi tylko domyślne albo nic.
- **Przyczyna:** Medusa 2.21 przekazuje `options` tylko modułom pluginu; subskrybent dostaje surowe `pluginOptions`, a workflow, kroki i trasy nie dostają nic.
- **Rozwiązanie:** plugin bez tabel rejestruje mały moduł bez modeli (`MedusaService({})`, `resolveOptions` w konstruktorze, `getOptions()`) i jeden helper `xOptions(container)`; migracji i tabel nie przybywa (dowód: `db:migrate` na kopii bazy „Skipped”, w buildzie brak `migrations/` i `models/`). Sklep nie wpisuje tego modułu w `modules`. Haki sklepu (`resolveContact`, `onAccountDeleted`) to funkcje w opcjach; błąd haka usuwania przerywa usuwanie, a dotychczas wymazane dane nie wracają.

## Layout maila z React Email: zgodność ze sklepem sprawdź snapshotem
Słowa: `react-email`, `<!-- -->`, snapshot HTML, `NBSP`, layout

- **Objaw:** po przeniesieniu layoutu do kitu HTML maili różni się od dotychczasowego (inne odstępy, komentarze, link w stopce).
- **Przyczyna:** `react-dom` wstawia `<!-- -->` między sąsiednimi węzłami tekstowymi i React Email je zostawia, więc zmiana `{a} {b}` na szablon `` {`${a} ${b}`} `` zmienia bajty; do tego twarda spacja w telefonie (U+00A0) i style budowane z motywu.
- **Rozwiązanie:** zanim ruszysz sklep, dodaj w nim test parytetu z snapshotami HTML wszystkich maili (znormalizowanymi), przenieś layout, uruchom ten sam test bez zmiany snapshotów. Zachowaj podział węzłów tekstu jak w oryginalnym JSX.

## Implementer w subagencie zostaje na gałęzi
Słowa: `detached HEAD`, `git checkout`, subagent, wydanie, `npm view`, `.medusa/server/src`

- **Objaw:** pakiet wyszedł do rejestru bez części plików (0.1.0 `medusa-accounts` bez tras i middleware).
- **Przyczyna:** implementer pracował na odłączonym HEAD (albo nie na gałęzi zadania), commity nie trafiły do gałęzi, która została scalona i wydana.
- **Rozwiązanie:** przed każdym commitem `git branch --show-current` (ma być gałąź zadania); w poleceniu dla implementera podaj gałąź i zakaz `git checkout <sha>`. Przed uznaniem wydania za dobre: `npm view @cloud-house/<pakiet>@<wersja> --registry=https://npm.pkg.github.com`, a po instalacji w sklepie sprawdź zawartość `node_modules/@cloud-house/<pakiet>/.medusa/server/src` (trasy, middleware, opcje). Niepełną wersję zastąp nową; nie nadpisuj opublikowanej.

## Katalogi `.superpowers` w repozytorium
Słowa: `.superpowers`, briefy, raporty, `git status`, lint

- **Objaw:** briefy i raporty zadań (`.superpowers/sdd/...`) trafiają do commitów albo do lintu.
- **Przyczyna:** to robocze notatki przepływu pracy z agentami, nie część kodu.
- **Rozwiązanie:** `.superpowers` w `.gitignore` (lub w `.git/info/exclude`) i poza zakresem Biome; nie dodawaj ich przez `git add -A` bez sprawdzenia `git status`.

## Wydanie nieodwracalne: sprawdź sklep na tarballu, zanim wydasz
Słowa: `pnpm pack`, tarball, `file:`, parytet, wydanie, rejestr

- **Objaw:** błąd przeniesienia (inny payload, inny mail, inna trasa) wychodzi dopiero po wydaniu, gdy wersji nie da się wycofać.
- **Przyczyna:** testy sklepu na pakiecie z rejestru są możliwe dopiero po publikacji.
- **Rozwiązanie:** `pnpm build && pnpm pack` w pakiecie, w sklepie `"@cloud-house/<pakiet>": "file:<ścieżka>.tgz"`, pełne testy (snapshoty maili i payloadów bez zmian, HTTP, `db:migrate` na kopii bazy), dopiero potem wydanie i przypięcie wersji z rejestru (wpis w `minimumReleaseAgeExclude`, odświeżony lockfile).

## `medusa plugin:build` bez katalogu `src/admin`
Słowa: `plugin:build`, `__admin-extensions__.js`, ENOENT, `.gitkeep`

- **Objaw:** `medusa plugin:build` kończy się `ENOENT … src/admin/__admin-extensions__.js` w pluginie bez panelu admina.
- **Przyczyna:** budowanie rozszerzeń admina zawsze zakłada katalog `src/admin`.
- **Rozwiązanie:** pusty `src/admin/.gitkeep` (tak ma `medusa-accounts`).

## Test HTTP w test-shopie: zamówienie klienta zmienia właściciela
Słowa: `placeOrder`, `account_customer_id`, `ownOrder`, `order.placed`, test-shop

- **Objaw:** trasa konta (`ownOrder`) zwraca 404 dla zamówienia, które test założył klientowi, choć tuż po `placeOrder` `customer_id` się zgadza.
- **Przyczyna:** subskrybent `order.placed` pluginu `medusa-accounts` przepisuje zamówienie na innego klienta (rekord gościa), gdy koszyk nie wskazuje konta.
- **Rozwiązanie:** `placeOrder(..., { customerId, cartMetadata: { account_customer_id: customerId } })`, jak w `account-orders-link.spec`.

## Jest: „Converting circular structure to JSON” zamiast błędu asercji
Słowa: `circular`, `AxiosError`, `jest-worker`, `--runInBand`, `api.post`

- **Objaw:** pakiet HTTP w test-shopie kończy się `Jest worker encountered 4 child process exceptions` i zerem testów.
- **Przyczyna:** test rzucił `AxiosError` (żądanie z kodem 4xx bez `send(...)`), a worker nie umie przesłać go do rodzica.
- **Rozwiązanie:** `TEST_TYPE=integration:http NODE_OPTIONS="--experimental-vm-modules --max-old-space-size=8192" pnpm exec jest --runInBand <plik>` pokazuje prawdziwy błąd; w testach oczekiwany błąd łap przez `send(...)`.

## `exports` pluginu: `./modules/*` zasłania głębokie importy serwisu modułu
Słowa: `exports`, `./modules/*`, `./*`, deep import, `modules/<nazwa>/service`

- **Objaw:** `import … from '@cloud-house/<plugin>/modules/<nazwa>/service'` wskazuje na `…/modules/<nazwa>/service/index.js` i nie działa.
- **Przyczyna:** wzorzec `./modules/*` jest dłuższy niż `./*`, więc wygrywa i dokleja `/index.js`.
- **Rozwiązanie:** typy i stałą modułu eksportuj z indeksu pakietu (`FURGONETKA_MODULE`, `type FurgonetkaModuleService`, typy wierszy); głębokie ścieżki `…/lib/<plik>` zostaw tylko testom sklepu.

## Test modułowy pluginu z wymaganymi opcjami
Słowa: `moduleIntegrationTestRunner`, `moduleOptions`, `*_missing_option`

- **Objaw:** wszystkie testy modułowe padają przy tworzeniu serwisu (`…_missing_option`), choć testują tabele.
- **Przyczyna:** serwis modułu waliduje opcje w konstruktorze (jak przy starcie sklepu), a runner tworzy go bez nich.
- **Rozwiązanie:** `moduleOptions: { … }` w `moduleIntegrationTestRunner` z minimalnym zestawem wymaganych opcji; po dodaniu nowej wymaganej opcji uzupełnij go (pełny przebieg kitu to wyłapie).

## Realizacja zamówienia w teście HTTP test-shopa
Słowa: `createOrderFulfillmentWorkflow`, `service_zone`, shipping method, stock location, fulfillment set

- **Objaw:** `Cannot read properties of undefined (reading 'service_zone')` przy tworzeniu realizacji dla zamówienia założonego w module Order.
- **Przyczyna:** workflow czyta opcję dostawy z metody dostawy zamówienia; bez metody z prawdziwą opcją, strefy i lokalizacji magazynu nie ma skąd.
- **Rozwiązanie:** pomocnik `setupOutbound` (lokalizacja z adresem i telefonem, zestaw wysyłki ze strefą, link do dostawcy `manual_manual`, opcja dostawy) i `placeOrder(…, { shippingOptionId })`.

## Aliasy `timeout` na macOS i testy w tle
Słowa: `timeout: command not found`, `run_in_background`

- **Objaw:** polecenie z `timeout 250 pnpm test…` nie wypisuje wyników, a wygląda jak zawieszone testy.
- **Przyczyna:** macOS nie ma polecenia `timeout` (zsh zgłasza błąd, który ginie w `grep`).
- **Rozwiązanie:** uruchamiaj testy bez `timeout`; długie przebiegi w tle (`run_in_background`) i czekaj na powiadomienie.

## Plugin z panelem: `src/admin` poza głównym tsc i kod współdzielony ze sklepem
Słowa: `plugin:build`, `src/admin`, `tsup`, `admin-kit`, `.d.mts`, TS1479

- **Objaw:** `medusa plugin:build` pada na typach DOM (`HTMLInputElement`, `files`, `click`), gdy plik z panelu trafi do głównej kompilacji; typy `.d.mts` z tsup nie działają w sklepie na CJS (TS1479).
- **Przyczyna:** `src/admin` ma własny tsconfig z DOM i jest budowany osobno; główny tsc go wyklucza. Eksport dla panelu sklepu (`./admin-kit`) musi leżeć w `src/admin`, nie w `src/`.
- **Rozwiązanie:** wejście tsup w `src/admin/kit.ts` z `tsconfig: src/admin/tsconfig.json`, skrypt budowania kopiuje `dist/admin-kit.d.mts` do `dist/admin-kit.d.ts`; React, `@medusajs/*` i `react-router-dom` jako externals i peery.

## Blokada wiersza w zapisie (dwa równoległe zapisy tego samego wpisu)
Słowa: `lockedEntry`, `FOR UPDATE`, `manager.execute`, `getConnection().execute`

- **Objaw:** dwa jednoczesne zapisy obu się udają, a przegrany po błędzie przywraca stary stan nad zwycięzcą.
- **Przyczyna:** brak blokady wiersza; `getConnection().execute` działa poza transakcją workflow, więc blokada nic nie robi.
- **Rozwiązanie:** `SELECT … FOR UPDATE` przez `manager.execute` (transakcja kroku) i wycofanie tylko wtedy, gdy ten krok sam utworzył albo zapisał wpis (`created || wrote`).

## Główny indeks pluginu nie importuje workflows ani core-flows
Słowa: `src/index.ts`, `@medusajs/core-flows`, `exports`, `workflows/<nazwa>`

- **Objaw:** import pluginu w `medusa-config.ts` ładuje workflows za wcześnie i zrywa start.
- **Rozwiązanie:** indeks eksportuje tylko typy, opcje i rejestr; workflows dostępne głęboką ścieżką `@cloud-house/<plugin>/workflows/<nazwa>`.

## `next/navigation.js` w pakiecie psuje build tras (Turbopack)
Słowa: `next/navigation.js`, `redirect`, route handler, `app-router-context.js`, `Could not parse module`

- **Objaw:** `next build` pada na `/api/<trasa>` i `/sitemap.xml` z `Could not parse module …/app-route/vendored/contexts/app-router-context.js`.
- **Przyczyna:** pakiet musi importować `next/*` z rozszerzeniem `.js` (Node ESM nie rozwiązuje innych), a Next aliasuje dla route handlerów tylko `next/navigation` bez rozszerzenia.
- **Rozwiązanie:** w kodzie pakietu wykonywanym w route handlerach nie używaj `redirect()`; zwracaj `Response.redirect(new URL(target, request.url), 307)`. `next/headers.js` i `next/cache.js` działają. Strażnik: test na `dist`, że `server.js` nie zawiera `next/navigation`.

## Dwie konfiguracje tsup z `clean: true` kasują sobie pliki
Słowa: `tsup`, `defineConfig([…])`, `banner`, `'use client'`, `.d.ts`

- **Objaw:** po buildzie brakuje `dist/<wejście>.d.ts` albo `.d.cts` drugiego wejścia.
- **Przyczyna:** konfiguracje działają równolegle; `clean` jednej usuwa wyniki drugiej. Dyrektywę `'use client'` da się dodać tylko bannerem całej konfiguracji, więc wejście klienckie potrzebuje własnej.
- **Rozwiązanie:** `clean: false` w obu i `rm -rf dist && tsup` w skrypcie `build`; sprawdź `head -c 14 dist/<klient>.js`.

## `vi.mock('server-only')` nie obejmuje pakietu z `node_modules`
Słowa: `server.deps.inline`, `server-only`, `This module cannot be imported from a Client Component module`

- **Objaw:** testy sklepu, które pośrednio importują pakiet kitu z `server-only`, padają mimo mocka.
- **Rozwiązanie:** dopisz pakiet do `server.deps.inline` w `vitest.config` projektu `unit` (jak `next-medusa`).

## Hooki workflow i subskrybenci w pluginie ładują się bez dodatkowego kodu
Słowa: `workflows/hooks`, `addShippingMethodToCartWorkflow.hooks.validate`, `src/subscribers`, plugin

- **Zasada:** Medusa 2.21.2 ładuje `src/workflows/hooks/*` i `src/subscribers/*` pluginu tak samo jak sklepu; funkcja rejestrująca nie jest potrzebna. Sprawdź to testem HTTP w test-shopie (hook zwraca 400 z komunikatem), nie założeniem.
- **Pułapka:** po przeniesieniu kodu ze sklepu do pluginu usuń oryginały w sklepie (inaczej hook uruchomi się dwa razy).

## Plugin importuje kod innego pluginu: wystaw to w głównym indeksie, ale bez `core-flows`
Słowa: `parcelClassesOf`, `FURGONETKA_MODULE`, `container.resolve`, peer

- **Objaw:** sklep bez drugiego pluginu przestaje startować albo rzuca w trasie.
- **Rozwiązanie:** sprawdź `container.resolve(<MODUŁ>)` w `try/catch` przed wywołaniem funkcji drugiego pluginu i zwróć „brak” (pusta lista); peer deklaruj w `peerDependencies`.

## Siatka parity w sklepie łapie zmiany tekstu logów
Słowa: parity, snapshot, `toHaveBeenCalledWith`, logger

- **Objaw:** po przeniesieniu kodu pada test sklepu, który sprawdza treść ostrzeżenia (np. numer zamówienia w logu).
- **Rozwiązanie:** zamiast zmieniać test, daj opcji kontekst (`resolveContact(container, { logger })`), żeby sklep odtworzył dotychczasowy komunikat.

## E2E sklepu a ukryte demo w bazie deweloperskiej
Słowa: Playwright, `allround-wave`, `pompka-elektryczna-12v`, 404 karty produktu

- **Objaw:** testy koszyka i kasy padają na „Dodaj do koszyka” (timeout) albo `Cannot read properties of undefined (reading 'variants')`.
- **Przyczyna:** testy E2E używają katalogu demo, a w bazie deweloperskiej demo jest ukryte (prawdziwy katalog).
- **Rozwiązanie:** E2E na kopii bazy z opublikowanym demo; na samej bazie deweloperskiej sprawdzaj przepływ ręcznie na prawdziwych produktach i zapisz, że E2E nie biegło.

## Przebieg CI po zatwierdzeniu: czekaj na przebieg bieżącego commita PR
Słowa: `action_required`, `Version Packages`, `--admin`, BLOCKED

- **Objaw:** `gh pr merge` odmawia („use administrator privileges”), choć zatwierdzony przebieg skończył się sukcesem.
- **Przyczyna:** bot przepiął PR „Version Packages” (nowy commit po scaleniu innego PR) i nowy przebieg znów czeka na zatwierdzenie.
- **Rozwiązanie:** bierz `headRefOid` PR, zatwierdź przebieg o tym `headSha`, czekaj na `completed success` i sprawdź, że `headRefOid` się nie zmienił.

## Plugin bez opcji w `medusa-config.ts`: sama nazwa, nie `{ resolve }`
Słowa: `defineConfig`, `plugins`, `TS2769`, `options' is missing`, `resolve`

- **Objaw:** `{ resolve: '@cloud-house/medusa-account-orders' }` w `plugins` – typecheck sklepu: `Property 'options' is missing in type '{ resolve: string; }'`.
- **Przyczyna:** typ wpisu `plugins` w Medusie 2.21 to `string | { resolve: string; options: Record<string, unknown> }` (źródło: krok 7 kitu, 2026-11-30).
- **Rozwiązanie:** plugin bez opcji wpisuj samą nazwą (`'@cloud-house/medusa-account-orders'`), także w README i w `apps/test-shop`.

## Trasa testowa w `apps/test-shop` zasłania trasę pluginu
Słowa: `test-shop`, `src/api`, trasa sklepu, ta sama ścieżka, `ownOrder`

- **Objaw:** nowy plugin dodaje trasę pod ścieżką, którą `apps/test-shop` ma już jako własną trasę testową (`/store/account/orders/:id` do sprawdzania `ownOrder`) – test HTTP pluginu trafia w trasę sklepu testowego.
- **Przyczyna:** trasy aplikacji i pluginów są w jednym drzewie; trasa aplikacji o tej samej ścieżce wygrywa (źródło: krok 7 kitu, 2026-11-30).
- **Rozwiązanie:** przed dodaniem trasy do pluginu sprawdź `apps/test-shop/src/api`; własną trasę testową przenieś pod inną ścieżkę (tu `/store/account/test-orders/:id`) razem z wpisem w `middlewares.ts` i testem.
