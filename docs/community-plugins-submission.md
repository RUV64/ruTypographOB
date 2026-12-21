# Заявка в Obsidian Community

Статус: **подготовлено к отправке через developer dashboard**.

## Что изменилось

С мая 2026 Obsidian принимает плагины не через PR в `obsidianmd/obsidian-releases`, а через
портал [community.obsidian.md](https://community.obsidian.md). Открытие pull request в
`obsidian-releases` отключено, запись в `community-plugins.json` больше не подаётся.
Каждая версия плагина проходит автоматическую проверку на соответствие
[Developer policies](https://docs.obsidian.md/Developer+policies) и
[требованиям к плагинам](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins).

## Чек-лист перед отправкой

- [x] Публичный GitHub-репозиторий с исходниками.
- [x] В корне репозитория (на `HEAD` ветки `main`): `README.md`, `LICENSE`, `manifest.json`, `versions.json`.
- [x] `id` в `manifest.json` не содержит `obsidian` (сейчас `rutypograph-ob`).
- [x] `description` короче 250 символов, заканчивается точкой и не содержит слово «Obsidian» (сейчас 200).
- [x] Версия в `manifest.json` совпадает с тегом GitHub Release (`2.5.0`).
- [x] В Release приложены `main.js` и `manifest.json` (`styles.css` опционален).
- [x] `pnpm run lint`, `pnpm test`, `pnpm run build`, `pnpm run submission:check` проходят.
- [x] CI (GitHub Actions) на Node 24 зелёный.
- [ ] Аккаунт Obsidian и подключённый GitHub-аккаунт на community.obsidian.md.
- [ ] `minAppVersion` соответствует реально требуемой версии Obsidian.

## Порядок отправки

1. Войти на [community.obsidian.md](https://community.obsidian.md) под аккаунтом Obsidian.
2. В профиле подключить GitHub (OAuth). Передаются только имя пользователя и список
   публичных репозиториев — это проверка владения репозиторием.
3. Открыть developer dashboard → **Add plugin or theme** → выбрать репозиторий
   `RUV64/ruTypographOB`.
4. Заполнить карточку: название, описание, категории, модель оплаты (**Free**),
   при необходимости ссылки на спонсорство.
5. Нажать **Submit**. Автопроверка запускается сразу, результаты обычно появляются
   в течение нескольких минут.
6. Если ошибок нет — плагин появляется в поиске и в приложении в течение 24 часов.

## Если автопроверка нашла ошибки

Dashboard показывает конкретные замечания с файлами и строками. Порядок исправления:

1. Внести правки в код и обновить `version` в `manifest.json` (и `versions.json`).
2. Опубликовать новый GitHub Release по тегу `v<version>` с `main.js` и `manifest.json`.
3. Повторить проверку в dashboard. Версию без изменений повторно не отправляют.

## Зеркало на GitHub

Каталог Obsidian читает исходники с публичного GitHub-репозитория
`RUV64/ruTypographOB`, поэтому GitLab остаётся основной площадкой разработки,
а GitHub — витриной с полным исходником.

- Первичная выгрузка: `git remote add github git@github.com:RUV64/ruTypographOB.git`
  и `git push --force github main:main dev-mix:dev-mix`.
- Автоматически зеркалит job `mirror_github` в `.gitlab-ci.yml` (stages: `... → mirror`).
  Он пушит ветки `main`/`dev-mix` и теги из GitLab в GitHub.
- Job требует **masked** CI-переменной `GITHUB_MIRROR_TOKEN` — fine-grained PAT
  с правами **Contents: Read and write** на `RUV64/ruTypographOB`.
  Без переменной job пропускается, пайплайн не падает.
- Важно: GitHub читает `manifest.json` на `HEAD` ветки `main`, поэтому после
  merge request `dev-mix → main` зеркало обновит `main` автоматически.

## Что читает каталог

- `manifest.json` на `HEAD` ветки по умолчанию (`main`);
- файлы `main.js`, `manifest.json`, `styles.css` из GitHub Release, тег которого
  совпадает с `version` в манифесте.

Поэтому `release` нужен даже при корректном манифесте в репозитории.

## Что попадает в установку

- Каталог доставляет только `main.js`, `manifest.json` и (опционально) `styles.css`.
- Локали и встроенный компактный словарь ёфикатора (~58 000 слов, сжат gzip) скомпилированы
  в `main.js`, поэтому отдельные файлы в установке не нужны.
- Полный `data/yo.json` плагин скачивает по кнопке **Скачать** прямо из репозитория
  по тегу версии (`raw.githubusercontent.com`) и проверяет по sha256; в релиз кладём
  только `main.js`, `manifest.json` и `styles.css`, как ожидает каталог.

## Локальная проверка

```bash
pnpm run lint
pnpm test
pnpm run build
pnpm run submission:check

node -e "
const m = require('./manifest.json');
const errors = [];
if (m.id.includes('obsidian')) errors.push('id содержит obsidian');
if (m.description.length > 250) errors.push('description > 250 символов');
if (!m.description.endsWith('.')) errors.push('description без точки');
if (!/^\d+\.\d+\.\d+$/.test(m.version)) errors.push('version не x.y.z');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('manifest OK:', m.id, m.version);
"
```

Дополнительно можно прогнать официальный
[eslint-plugin](https://github.com/obsidianmd/eslint-plugin) Obsidian — он проверяет код
по тем же правилам, что и автопроверка каталога.

## Полезные ссылки

- [Submit your plugin](https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin)
- [Set up and claim](https://docs.obsidian.md/community-directory/set-up-and-claim)
- [Submission requirements for plugins](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins)
- [Developer policies](https://docs.obsidian.md/Developer+policies)

После публикации новые версии выходят через GitHub Releases: каталог проверяет каждую
версию автоматически, повторно подавать заявку не нужно.
