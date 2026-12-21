# Дистрибуция и релизы

Как выпускать ruTypographOB и где живут артефакты.

## Версии и теги

- Версия задаётся в `manifest.json` (и дублируется в `package.json`, `versions.json`, `README`, `main.ts`).
- Тег — **числовой, без префикса `v`** (например, `2.5.0`). Тег обязан совпадать с `manifest.json` —
  это проверяет release-workflow, иначе Obsidian не сопоставит релиз с плагином.
- `versions.json` сопоставляет версию плагина с `minAppVersion`.

## Артефакты релиза

`pnpm run build` собирает `release/rutypograph-ob-v.<version>/` и zip. В релиз попадают **только**
`main.js`, `manifest.json`, `styles.css` (переводы и встроенный словарь скомпилированы в `main.js`,
см. `src/i18n` и `src/yo-builtin.ts`). Лишние файлы каталог Obsidian помечает рекомендацией —
поэтому `data/` в релиз не кладётся.

- Провенанс сборки: GitHub Actions **attestations** (см. `.github/workflows/release.yml`).
- Тело релиза генерируется из `CHANGELOG.md`: `pnpm run release:notes [-- <version>]` → `release/notes.md`.

## Каталог Obsidian (Community Plugins)

- `pnpm run submission:check` — обязательные проверки (манифест, версии, размеры, словарь).
- Заявка: PR в `obsidianmd/obsidian-releases` (инструкция — `docs/community-plugins-submission.md`).
- Для карточки нужны: описание на английском, скриншоты (Live Preview, настройки, превью),
  ссылка на репозиторий. Скриншоты снимаются вручную.

## BRAT (бета-канал)

BRAT ставит плагин прямо из GitHub-релизов — отдельная настройка не нужна. Достаточно,
чтобы релиз содержал `main.js`/`manifest.json`/`styles.css`.

## Документация (сайт)

`docs/` можно опубликовать как GitHub Pages (Jekyll рендерит Markdown):

1. Settings → Pages → Source: **GitHub Actions** (workflow `pages.yml`).
2. Конфиг — `docs/_config.yml` (тема `jekyll-theme-minimal`, плагины `jekyll-relative-links`
   и `jekyll-optional-front-matter`), главная — `docs/index.md`.
3. Для GitLab — job `pages` в `.gitlab-ci.yml` (ruby + jekyll, артефакт `public/`);
   включите Pages в настройках проекта.

Альтернатива — GitLab Pages (репозиторий зеркалится на GitLab).

## i18n

- `pnpm run i18n:report` — паритет ключей и пустые значения по всем локалям.
- `pnpm run i18n:template -- <locale>` — создать шаблон новой локали (заготовка из `en`).
- Обе проверки запускаются в CI (`.github/workflows/ci.yml`).

## Качество

- `pnpm test` — юнит/integration/snapshot/property-тесты.
- `pnpm run test:coverage` — пороги покрытия (lines/functions 80, branches 75, statements 80).
- `pnpm run fuzz` / `fuzz:long` — property-fuzz `protect()` (в т.ч. по расписанию).
- `pnpm run build:core` / `pnpm run core:cli` — headless-пакет `@rutypograph/core`.
