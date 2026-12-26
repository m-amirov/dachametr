# Локальный MVP candidate — релиз и хостинг

## Статус и разрешения
- Исторический Market Gate 1 BLOCKED. Разрешение на разработку 25.12.2026; отдельные owner visual acceptance, merge, staging/production deploy, DNS, production indexing, аналитика и реклама не получены. Не объявлять готовым к публичному релизу до закрытия gate.
- Ветка `feat/mvp-demand-pilot` — от PR #18 baseline b5012b3. Draft quick CI (unit + typecheck + две сборки, статическая SEO проверка); полный UI только `ready_for_review`, `full-ci` или push main. Fast checks не заменяют full gate. Перед релизом frozen HEAD, не пушить во время full CI; не пропускать старые 40 браузерных тестов и новые MVP.

## Сборка
1. Node 22.16.0; `npm ci --ignore-scripts --no-audit --no-fund`.
2. `npm run verify:mvp`; `npm run test:browser` (после установки Chromium). `npm run check:mvp-pages` проверяет source HTML.
3. `dist` — закрытый preview: noindex, robots disallow; содержит `/proekt/` для regression, не предназначен для production. `dist-release` — локальный кандидат, никаких запросов к хостингу. Только статические HTML, CSS, JS, favicon, sitemap, robots, 404. Нет базы, аккаунтов, внешних assets, trackers, legacy Atlas. Выгружать **содержимое** `dist-release`, но только после подтверждения.
4. Для статической проверки `python3 -m http.server 4186 --bind 127.0.0.1 --directory dist-release`; 200 на `/`, три калькулятора, `/o-proekte/`, `/politika-konfidencialnosti/`, sitemap и robots; 404 на неизвестный URL. Для реального хостинга настройте собственную страницу 404 с HTTP 404, не fallback в SPA. Проверить slash и canonical https://dachametr.ru.
5. `MVP_EVIDENCE_DIR=/tmp/dachametr-evidence npm run capture:mvp-evidence` при работающем local release server. Script проверяет чистый checkout, commit SHA, browser version, SHA256 каждого release файла и 35 снимков. Эмуляция не физический телефон.
6. Создать ZIP с относительными путями и manifest SHA256. Проверить ZIP (`unzip -t`), содержимое и размер, не включать env/git/тестовые данные. Сохранить артефакт предыдущего deploy перед заменой; план rollback — восстановить прошлую сборку и проверить HTTP и UI.

## Gate checklist (до выдачи разрешения на public)
- [ ] Owner visual acceptance на 390/1440 и пользовательский тест 4/5 без подсказок ≤60 сек.
- [ ] Full CI на frozen HEAD; Chromium E2E/axe, critical Firefox/WebKit, реальный Android и проверка iOS/клавиатуры; состояние invalid без старых ответов, focus/reload/clip, no overflow. A11y automation не заменяет manual AT. Lighthouse lab LCP/CLS, network security/asset rights, `npm audit`; field INP/CWV после запуска. Severity P0/P1 = 0.
- [ ] Согласовать ответственного и публичную политику приватности с реальным хостингом. Пока нет аналитики/рекламы; никакой передачи полей, названий, URL fragment или личных данных. При отдельном согласии на Метрику: explicit clean pageview URL, `trackHash=false`, Webvisor off, allowlisted payload-free goals; synthetic `#dm` share token (включая закодированную форму) не должен попадать ни в один outbound request, при этом restore/событие остаются рабочими. FAIL → счётчик выключен.
- [ ] После согласия владельца подобрать существующий тариф обычного статического хостинга, проверить бюджет, права, поддерживаемые HTTPS/404/cache/headers/rollback. Staging закрыть доступом или noindex; не снимать production блокировку случайно. DNS и production deploy отдельно подтвердить; не покупать услугу без согласия.
- [ ] HTTPS redirect и canonical, no soft 404, correct MIME/charset, compression, hashed assets cache, короткий cache HTML, CSP (сначала staging), Referrer-Policy и X-Content-Type-Options. Staging noindex; production remove block только с owner approval. Повторить smoke в actual deployed build, а не только localhost.
- [ ] Подключить Яндекс Вебмастер и sitemap после approve. 14 дней индекс; 30 дней первые реальные clicks/visits и завершения (предлагаемый размер выборки 100 органических входов, 30% валидных результатов, 5+ полезных действий на 100 входов); отсутствие достаточной выборки = inconclusive. 60–90 дней/весенний сезон — решение о расширении. РСЯ после отдельной модерации/решения, не добавлять ради раннего RPM.

## Cross-engine gate

`npm run test:browser:cross` starts the local static `dist-release` server and validates all three calculators in Firefox and WebKit at 390/1440. In cloud audit Firefox could not initialize its profile and WebKit lacked GTK libraries; these are environment launch blockers, not evidence that the site passes or fails. The frozen full CI installs the official Playwright engine dependencies and runs this gate; do not mark it PASS until a real successful run.
