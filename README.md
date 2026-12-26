# ruTypographOB

**English** · [Русский](#русская-версия)

Russian typography plugin for [Obsidian](https://obsidian.md): soft hyphens, non-breaking spaces, guillemet quotes, dashes, number/date/currency formatting, a yoficator, live mode, and paste handling — with protection for Markdown, code, and math.

[![Obsidian](https://img.shields.io/badge/Obsidian-%E2%89%A51.0.0-7C3AED?logo=obsidian&logoColor=white)](https://obsidian.md)
[![Version](https://img.shields.io/badge/version-3.5.0-blue)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Locales](https://img.shields.io/badge/locales-7-blue)](locales)
[![Node](https://img.shields.io/badge/node-%E2%89%A524-339933?logo=node.js&logoColor=white)](requirements.txt)
[![Runtime dependencies](https://img.shields.io/badge/runtime%20deps-0-success)](package.json)

## Table of contents

- [Features](#features)
- [Quick example](#quick-example)
- [Installation](#installation)
- [Usage](#usage)
  - [Commands](#commands)
  - [Presets](#presets)
  - [Live mode](#live-mode)
  - [Paste handling](#paste-handling)
  - [Custom replacements and protections](#custom-replacements-and-protections)
  - [Symbol format](#symbol-format)
  - [Yoficator](#yoficator)
- [Settings reference](#settings-reference)
- [Markdown protection](#markdown-protection)
- [Compatibility and limitations](#compatibility-and-limitations)
- [Architecture](#architecture)
- [Development](#development)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgments](#acknowledgments)

## Features

- **Soft hyphens** — placement of `U+00AD` based on Hypher and Russian hyphenation patterns; an option to skip headings (ATX and Setext) and remove hyphens already present there.
- **Spaces and joins** — non-breaking spaces between function words, particles, numbers and units, initials, abbreviations (`№`, `§`, `p.`), and address parts.
- **Symbols** — ellipsis, repeated punctuation, arrows, math symbols (including `10×5`), `©`/`™`/`®`, fractions, apostrophe, Roman numerals, word repetitions, and spacing after punctuation.
- **Keyboard layout typos** — fixes words typed in the wrong layout (`ghbdtn` → `привет`) and Latin look-alikes inside Russian words; off by default.
- **Numbers and currency** — digit grouping, decimal comma, currencies, ordinals, ISO dates and months, phone numbers, `million`/`billion`.
- **Quotes and dashes** — nested `«… „…“ …»`, dialogue dashes, ranges, and hyphenated constructions.
- **Yoficator** — `е → ё` replacement using the `yo.json` dictionary (off by default).
- **Application modes** — whole document or selection, hyphens only, typography without hyphens, live mode, paste handling.
- **Markdown protection** — frontmatter, fenced/inline code, links, wiki links and embeds, HTML, tags, math/KaTeX/MathJax, callout markers, tables, block IDs, and Templater constructs.
- **Extensibility** — custom replacements and protections, settings presets, a custom yoficator dictionary.
- **Localization** — UI in `ru`, `en`, `be`, `uk`, `de`, `zh-CN`, `fr` with automatic detection of the Obsidian language.

## Quick example

| Before | After |
| --- | --- |
| `Он сказал: "Привет, мир"... 5 кг, 100 руб., 25-ый этаж.` | `Он сказал: «Привет, мир»… 5 кг, 100 ₽, 25-й этаж.` |
| `2023-10-25, 2345123.14` | `25.10.2023, 2 345 123,14` |
| `- Привет` (at the start of a line) | `— Привет` |

Part of the result is invisible in plain text: non-breaking spaces (`U+00A0`) and soft hyphens (`U+00AD`) render as a regular space and as a possible line-break point.

## Installation

The plugin is not yet published in the Obsidian Community Plugins directory (submission is being prepared, see [`docs/community-plugins-submission.md`](docs/community-plugins-submission.md)). Until then, use one of the options below.

### Via BRAT (beta channel)

1. Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin.
2. In BRAT settings, choose **Add Beta plugin** and enter the repository: `https://github.com/RUV64/ruTypographOB.git`.
3. Enable `ruTypographOB` in the list of installed plugins.

Once the submission is approved, the plugin can be installed from the Community Plugins directory.

### Manually

1. From the [GitHub Release](https://github.com/RUV64/ruTypographOB/releases) download `main.js`, `manifest.json`, and `styles.css` (or build the project from source, see [Development](#development)).
2. Put them into `<vault>/.obsidian/plugins/rutypographob/` (the folder name must match the plugin `id`, `rutypograph-ob`).
3. In Obsidian, open **Settings → Community plugins**, refresh the list, and enable **ruTypographOB**.

The plugin folder only needs `main.js`, `manifest.json`, and `styles.css`: translations and the built-in yoficator dictionary are compiled into `main.js`. A `data/yo.json` file appears only if you update the dictionary from settings.

### From source

```bash
git clone https://github.com/RUV64/ruTypographOB.git
cd ruTypographOB
pnpm install --frozen-lockfile
pnpm run build
```

The build output appears in `release/rutypograph-ob-v.<version>/rutypograph-ob/`. Copy it into `<vault>/.obsidian/plugins/rutypograph-ob/`. If `scripts/deploy.mjs` is configured, use `pnpm run deploy` or `pnpm run build:deploy`.

### Build requirements

- Node.js ≥ 24
- pnpm ≥ 9
- no external tools: the release zip is created in pure JS (`fflate`)

## Usage

### Commands

All commands are available through the Obsidian command palette (`Ctrl/Cmd+P`).

| Command | Action |
| --- | --- |
| **Apply hyphens** | Soft hyphens only, across the whole document or the selection. |
| **Apply hyphens and typography** | Full pipeline: hyphens plus all enabled rules. |
| **Apply typography** | All enabled rules without soft hyphens. |
| **Remove all typographic characters** | Removes non-breaking spaces and soft hyphens. |
| **Toggle live mode** | Switches automatic processing while typing. |
| **Typograph folder…** | Processes the current note's folder (preview, backups, rollback). |
| **Roll back last folder run** | Restores files from the latest folder run. |

The live-mode state is shown in the status bar; clicking it also toggles the mode.

#### Folder processing

**Typograph folder…** works on the folder of the active note (the vault root is not supported). It always shows a preview first, writes backups to the system temp folder (5 runs / 50 MB retention) and lets you roll back from the report or with **Roll back last folder run**. Files changed manually after a run are not overwritten. Desktop only.

### Presets

Presets set a group of rules at once (settings → presets block).

| Preset | What it enables |
| --- | --- |
| **Strict** | All rules except the yoficator and risky transformations. |
| **Soft** | Safe rules only: hyphens, function words, particles, units, ellipsis, quotes, ISO dates, and more. |
| **Publishing** | Typographic style without soft hyphens, dialogue dashes, yoficator, or repetitions — for layout work. |
| **Hyphens only** | All rules off; only soft-hyphen placement is active. |

### Live mode

Live mode applies typography as you type. It is **off** by default.

- Triggered after typing a trigger character (configurable) and after `Enter`.
- Deliberately does **not** place soft hyphens, to avoid getting in the way of editing.
- Document-level structural rules (trailing spaces, blank lines, final newline) are **not** applied — live mode works on a single line, so those rules would strip the space you just typed and insert an empty line.
- `Undo` reverts changes to the whole processed line.
- No processing happens inside protected blocks (code, math, frontmatter).

### Paste handling

When enabled, pasted text goes through the pipeline. Processing is not applied inside code, math, or frontmatter. Off by default.

While a plugin that handles paste itself is enabled (Paste Table, NamedLinks, Auto Link Title, and similar), paste typography yields to it so the two don't compete. This is the **Yield to other paste plugins** option, on by default.

### Custom replacements and protections

The **Advanced** group has three separate lists (one entry per line):

| Section | Syntax | Meaning |
| --- | --- | --- |
| **Custom replacements** | `text -> replacement` | Literal replacement. |
| **Custom replacements** | `~pattern/flags -> replacement` | Regular-expression replacement (`flags` after the last `/`, e.g. `~т\.е\./gi`). |
| **Custom replacements** | `#comment` | Ignored. |
| **Do not typograph (protection)** | `phrase` | The phrase is excluded from processing. |
| **Do not typograph (protection)** | `phrase -> replacement` | Forced replacement. |
| **Custom ё words** | `елка -> ёлка` | Adds a pair to the yoficator dictionary. |

Example:

```text
# Custom replacements
т.е. -> то есть
~\b(США|ОАЭ)\b/gi -> $1
# Protected phrases
все люди
ГОСТ Р
# Custom ё words
елка -> ёлка
```

> Rules written in the old single-field format are migrated automatically on the first launch; the old value stays in `data.json` for rollback.

### Symbol format

The **Advanced → Format of hyphen and non-breaking-space characters** switch:

- **Unicode** (`\u00A0`, `\u00AD`) — recommended, used by default.
- **HTML** (`&nbsp;`, `&shy;`) — only for export to formats that need HTML entities.

### Yoficator

- Enabled in settings (**Yoficator → Yoficator (е → ё)**), off by default.
- **Works right after installation:** a compact **basic** dictionary (a frequency-based core of ~1,500 most common ё-words) is gzip-compressed and compiled into `main.js`, so no separate file is needed. This matters for the Obsidian directory, which only installs `main.js`, `manifest.json`, and `styles.css`.
- **Updating the dictionary:** in the Yoficator settings group click **Download** — the plugin fetches the **full** `data/yo.json` (~58,000 words) from the repository at the version tag (`raw.githubusercontent.com`) and saves it to `<plugin>/data/yo.json`, which overrides the built-in dictionary; the download is verified by sha256. You can set the URL manually (the “Dictionary URL” field; `https` only).
- **Remove dictionary** resets to the built-in one.
- A custom dictionary path is relative to the plugin folder (default `data/`); after editing the file click **Reload** — no Obsidian restart required.
- Settings show the source and word count: built-in dictionary or downloaded file.

## Settings reference

Settings are grouped by purpose. Risky rules (those that change the meaning of symbols or break markup) are off by default.

Every setting has a small **?** icon — click it for a plain-language explanation and an example. Groups can be collapsed by clicking their heading or the chevron in the header.

| Group | Purpose | Examples |
| --- | --- | --- |
| **Hyphens** | Soft hyphens, minimum word length, heading exclusion. | `ти-по-гра-фи-ка` |
| **Spaces and joins** | NBSP for function words, particles, units, numbers, initials. | `5 кг`, `стр. 12` |
| **Symbols** | Ellipsis, punctuation, arrows, math symbols (incl. `×`), `©`, fractions, apostrophe, Roman numerals. | `...` → `…`, `10 x 5` → `10×5` |
| **Typos** | Fixes words typed in the wrong keyboard layout. Off by default. | `ghbdtn` → `привет` |
| **Numbers and currency** | Digit grouping, decimal comma, currencies, ordinals, dates, phones. | `100 руб.` → `100 ₽` |
| **Quotes and dashes** | Guillemets, nested quotes, dialogue dashes, ranges. | `"a"` → `«a»` |
| **Yoficator** | `е → ё` replacement using the dictionary. | `ещё` |
| **Live mode** | Automatic processing while typing and trigger characters. | — |
| **Paste** | Processing of pasted text; yields to other paste plugins. | — |
| **Advanced** | Custom replacements, symbol format, preview. | — |

The full list of rules and defaults is in [`src/defaults.ts`](src/defaults.ts) and [`src/settings-tab.ts`](src/settings-tab.ts).

## Markdown protection

The plugin does not modify the contents of protected regions:

- frontmatter (`--- … ---`);
- fenced code (```` ``` ````, `~~~`) and inline code (`` `…` ``);
- links, wiki links `[[…]]`, and embeds `![[…]]`;
- HTML tags and HTML blocks;
- math/KaTeX/MathJax (`$…$`, `$$…$$`);
- callout markers (`> [!note]`);
- tables, block IDs (`^id`), Templater constructs;
- user-defined `!` protections.

## Compatibility and limitations

- **Obsidian** ≥ 1.0.0 (`minAppVersion`), desktop and mobile (`isDesktopOnly: false`).
- **Node.js** ≥ 24 is required only for development and building; at runtime the plugin runs inside Obsidian.
- **Zero runtime dependencies**: Hypher and the hyphenation patterns are bundled into the build.
- The order of rules in the pipeline matters (especially for NBSP, SHY, quotes, and dashes).
- Live mode deliberately does not place soft hyphens.
- Some rules (arrows, math symbols, dialogue dashes, repetitions, keyboard-layout fixes, yoficator) are off by default due to the risk of false positives.

## Architecture

The single text-processing entry point is `processTypographText` in `src/core/processor.ts`. The same pipeline is used by commands, live mode, and paste handling.

```mermaid
flowchart LR
    A[Text] --> B[protect]
    B --> C[toUnicode]
    C --> D[applyPipeline]
    D --> E[fromUnicode]
    E --> F[restore]
    F --> G[Result]
```

- `main.ts` — plugin lifecycle, commands, live/paste, status bar, loading settings and locales.
- `src/typography.ts` — command scenarios: scope selection, warnings, preview, application.
- `src/core/processor.ts` — the `protect → toUnicode → applyPipeline → fromUnicode → restore` pipeline.
- `src/core/settings.ts` — effective settings for the `full`, `hyphens-only`, `typography-only` modes.
- `src/protect.ts` — masking of protected Markdown/HTML/Math regions and `!` phrases.
- `src/transforms/*` — independent rules `(text, ctx) => { text, count }` and the declarative `PIPELINE`.
- `src/live-protect.ts` — detection of multi-line protected constructs for live mode.
- `src/i18n/*`, `locales/*` — localization.

A detailed layer diagram and invariants are in [`docs/rutypo-skill.md`](docs/rutypo-skill.md), the full file tree is in [`docs/tree.md`](docs/tree.md), and the plan for a rule registry is in [`docs/rfc-rule-registry.md`](docs/rfc-rule-registry.md).

## Development

```bash
pnpm install              # install dependencies
pnpm run lint             # oxlint
pnpm run lint:obsidian    # official Obsidian review linter (eslint-plugin-obsidianmd)
pnpm run build            # tsc --noEmit + production build into release/
pnpm run dev              # watch build
pnpm run deploy           # copy the build into a local vault (if configured)
pnpm test                 # unit, integration, and snapshot tests
pnpm run test:watch       # tests in watch mode
pnpm run test:coverage    # coverage
pnpm run bench            # benchmarks
pnpm run generate:yo      # regenerate the built-in basic (frequency-core) dictionary
pnpm run fuzz             # fuzz check of protect()
pnpm run submission:check # Community Plugins readiness check
```

### Release build artifacts

A production build creates:

- `release/rutypograph-ob-v.<version>/rutypograph-ob/` — the plugin folder (`main.js`, `manifest.json`, `data/yo.json`, `data/LICENSE`);
- `release/rutypograph-ob-v.<version>.zip` — an archive containing the `rutypograph-ob` folder.

`<version>` comes from `manifest.json`. The `release/` directory is not committed: artifacts are built and attached to the GitHub Release.

### CI

- `.github/workflows/ci.yml` — lint, type check, tests, build, `submission:check`, and a short fuzz run on push/PR.
- `.github/workflows/fuzz.yml` — extended fuzz on a schedule.
- `.github/workflows/release.yml` — build and publish a GitHub Release on a `v*` tag.

### Adding a rule

1. Create a transform in `src/transforms/<name>.ts` with the `Transform` signature.
2. Add an entry to `PIPELINE` (`src/transforms/index.ts`) with correct `name`, `enabledKey`/`alwaysOn`, and position.
3. Add a flag in `src/types.ts` and a default in `src/defaults.ts`.
4. Add a toggle and localization in `src/settings-tab.ts` and `locales/*.json`.
5. Add tests in `tests/`.

The intended direction is a single rule registry as the source of truth for `PIPELINE`, the UI, and locales (see [`docs/rfc-rule-registry.md`](docs/rfc-rule-registry.md)).

## Project structure

```text
.
├── main.ts                # plugin entry point
├── src/
│   ├── core/              # processor and settings modes
│   ├── transforms/        # typography rules and PIPELINE
│   ├── protect.ts         # markup protection
│   ├── format.ts          # Unicode ↔ HTML entities
│   ├── live-protect.ts    # protection for live mode
│   ├── typography.ts      # command scenarios
│   ├── settings-tab.ts    # settings UI
│   ├── i18n/              # localization
│   ├── generated/         # generated compact yoficator dictionary
│   └── vendor/, patterns/ # hyphenation (Hypher + patterns)
├── locales/               # translation sources (compiled into main.js)
├── data/                  # yo.json — full yoficator dictionary (asset source)
├── tests/                 # tests
├── scripts/               # build, deploy, fuzz, submission check
└── docs/                  # project documentation
```

For the full tree with a description of every file, see [`docs/tree.md`](docs/tree.md).

## Troubleshooting

**The plugin does not appear in the list.**
Make sure the folder is named `rutypograph-ob` (matching `id` in `manifest.json`) and is located in `<vault>/.obsidian/plugins/`. Enable Community plugins and restart Obsidian.

**The yoficator does not work.**
Enable the option in settings; the built-in dictionary loads immediately (the status shows "Built-in dictionary"). If you use a custom file, check that `data/yo.json` is available or set a correct path.

**Live mode does not trigger.**
Check that the mode is enabled and that input ends with one of the trigger characters. Processing intentionally does not run inside protected blocks.

**Changes affected code or formulas.**
Make sure code blocks, math, and frontmatter are properly closed — an unclosed block is not recognized as protected.

**Settings disappeared after an update.**
Settings are stored in the plugin's `data.json`; new fields automatically receive default values.

## Contributing

1. Fork the repository and create a branch: `git checkout -b feature/my-feature`.
2. Install dependencies: `pnpm install --frozen-lockfile`.
3. Make your changes and add tests.
4. Verify: `pnpm run lint && pnpm test && pnpm run build`.
5. Open a pull request describing the changes and the motivation.

Please preserve public behavior and the settings format unless a change is explicitly intended. For new rules and locales, include tests.

## License

- **Plugin code** — MIT, see [`LICENSE`](LICENSE).
- **Dictionaries** (`data/`) — GNU GPL v3, see [`data/LICENSE`](data/LICENSE).
- **Hyphenation patterns and Hypher** — MIT, see [`src/patterns/LICENSE`](src/patterns/LICENSE) and [`src/vendor/hypher/LICENSE`](src/vendor/hypher/LICENSE).

## Acknowledgments

- [Hypher](https://github.com/bramstein/hypher) and [hyphenation.ru](https://github.com/bramstein/hyphenation) — hyphenation engine and patterns.
- [hyphenation/tex-hyphen](https://github.com/hyphenation/tex-hyphen) — source of the Russian patterns.
- Authors of the yoficator dictionary (Eugene Minkovskii, Alexander Krotov) — `data/yo.json`.
- Dmitry Bulgakov [](https://github.com/dbul7) for his contributions .
- The Obsidian community — the platform and the plugin API.

---

# Русская версия

[English](#rutypographob) · **Русский**

Типографский плагин для русского текста в [Obsidian](https://obsidian.md): мягкие переносы, неразрывные пробелы, кавычки-«ёлочки», тире, форматирование чисел, дат и валют, ёфикатор, live-режим и обработка вставки — с защитой Markdown, кода и математики.

[![Obsidian](https://img.shields.io/badge/Obsidian-%E2%89%A51.0.0-7C3AED?logo=obsidian&logoColor=white)](https://obsidian.md)
[![Version](https://img.shields.io/badge/version-3.5.0-blue)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Locales](https://img.shields.io/badge/locales-7-blue)](locales)
[![Node](https://img.shields.io/badge/node-%E2%89%A524-339933?logo=node.js&logoColor=white)](requirements.txt)
[![Runtime dependencies](https://img.shields.io/badge/runtime%20deps-0-success)](package.json)

## Содержание

- [Возможности](#возможности)
- [Быстрый пример](#быстрый-пример)
- [Установка](#установка)
- [Использование](#использование)
  - [Команды](#команды)
  - [Пресеты](#пресеты)
  - [Live-режим](#live-режим)
  - [Обработка вставки](#обработка-вставки)
  - [Пользовательские замены и защиты](#пользовательские-замены-и-защиты)
  - [Формат символов](#формат-символов)
  - [Ёфикатор](#ёфикатор)
- [Справочник настроек](#справочник-настроек)
- [Защита Markdown](#защита-markdown)
- [Совместимость и ограничения](#совместимость-и-ограничения)
- [Архитектура](#архитектура)
- [Разработка](#разработка)
- [Структура проекта](#структура-проекта)
- [Решение проблем](#решение-проблем)
- [Участие в разработке](#участие-в-разработке)
- [Лицензия](#лицензия)
- [Благодарности](#благодарности)

## Возможности

- **Мягкие переносы** — расстановка `U+00AD` на основе Hypher и русских паттернов переносов; отдельная опция «Не переносить слова в заголовках» (ATX и Setext) с удалением уже стоящих переносов.
- **Пробелы и склейки** — неразрывные пробелы между служебными словами, частицами, числами и единицами, инициалами, сокращениями (`№`, `§`, `стр.`), адресными частями.
- **Символы** — многоточие, повторяющаяся пунктуация, стрелки, математические символы (включая `10×5`), `©`/`™`/`®`, дроби, апостроф, римские цифры, повторы слов, пробелы после знаков.
- **Опечатки раскладки** — исправляет слова, набранные в неверной раскладке (`ghbdtn` → `привет`), и латинские похожие буквы внутри русских слов; по умолчанию выключено.
- **Числа и валюта** — разряды, десятичная запятая, валюты, порядковые числительные, ISO-даты и месяцы, телефоны, `млн`/`млрд`.
- **Кавычки и тире** — вложенные `«… „…“ …»`, диалоговые тире, диапазоны и дефисные конструкции.
- **Ёфикатор** — замена `е → ё` по словарю `yo.json` (по умолчанию выключен).
- **Режимы применения** — весь документ или выделение, только переносы, типографика без переносов, live-режим, обработка вставки.
- **Защита разметки** — frontmatter, fenced/inline code, ссылки, wiki-ссылки и embeds, HTML, теги, math/KaTeX/MathJax, callout-маркеры, таблицы, block-id, Templater.
- **Расширяемость** — пользовательские замены и защиты, пресеты настроек, собственный словарь ёфикатора.
- **Локализация** — интерфейс на `ru`, `en`, `be`, `uk`, `de`, `zh-CN`, `fr` с автоопределением языка Obsidian.

## Быстрый пример

| До | После |
| --- | --- |
| `Он сказал: "Привет, мир"... 5 кг, 100 руб., 25-ый этаж.` | `Он сказал: «Привет, мир»… 5 кг, 100 ₽, 25-й этаж.` |
| `2023-10-25, 2345123.14` | `25.10.2023, 2 345 123,14` |
| `- Привет` (в начале строки) | `— Привет` |

Часть результата невидима в тексте: неразрывные пробелы (`U+00A0`) и мягкие переносы (`U+00AD`) отображаются как обычный пробел и как место возможного переноса.

## Установка

Плагин ещё не опубликован в каталоге Obsidian Community Plugins (заявка готовится, см. [`docs/community-plugins-submission.md`](docs/community-plugins-submission.md)). До публикации доступны способы ниже.

### Через BRAT (beta-канал)

1. Установите плагин [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. В настройках BRAT выберите **Add Beta plugin** и укажите репозиторий: `https://github.com/RUV64/ruTypographOB.git`.
3. Включите `ruTypographOB` в списке установленных плагинов.

После одобрения заявки плагин можно будет устанавливать из каталога Community Plugins.

### Вручную

1. Из [GitHub Release](https://github.com/RUV64/ruTypographOB/releases) скачайте `main.js`, `manifest.json` и `styles.css` (или соберите проект из исходников, см. [Разработка](#разработка)).
2. Положите их в `<vault>/.obsidian/plugins/rutypograph-ob/` (имя папки должно совпадать с `id` плагина).
3. В Obsidian откройте **Settings → Community plugins**, обновите список и включите **ruTypographOB**.

В папке плагина достаточно `main.js`, `manifest.json` и `styles.css`: переводы и встроенный словарь ёфикатора скомпилированы в `main.js`. Файл `data/yo.json` появится только если обновить словарь кнопкой в настройках.

### Из исходников

```bash
git clone https://github.com/RUV64/ruTypographOB.git
cd ruTypographOB
pnpm install --frozen-lockfile
pnpm run build
```

Готовая сборка появится в `release/rutypograph-ob-v.<version>/rutypograph-ob/`. Скопируйте её в `<vault>/.obsidian/plugins/rutypograph-ob/`. Если настроен `scripts/deploy.mjs`, используйте `pnpm run deploy` или `pnpm run build:deploy`.

### Требования для сборки

- Node.js ≥ 24
- pnpm ≥ 9
- внешние утилиты не нужны: релизный zip собирается на чистом JS (`fflate`)

## Использование

### Команды

Все команды доступны через палитру команд Obsidian (`Ctrl/Cmd+P`).

| Команда | Действие |
| --- | --- |
| **Расставить переносы** | Только мягкие переносы во всём документе или выделении. |
| **Расставить переносы и применить типографику** | Полный пайплайн: переносы + все включённые правила. |
| **Применить типографику** | Все включённые правила без мягких переносов. |
| **Убрать все типографские символы** | Удаляет неразрывные пробелы и мягкие переносы. |
| **Вкл/выкл live-режим** | Переключает автоматическую обработку при вводе. |
| **Типографика папки…** | Обрабатывает папку текущей заметки (предпросмотр, бэкапы, откат). |
| **Откатить последнюю обработку папки** | Восстанавливает файлы из последнего прогона по папке. |

Статус live-режима отображается в строке состояния; клик по нему также переключает режим.

#### Пакетная обработка папки

Команда **Типографика папки…** работает по папке активной заметки (корень vault не поддерживается). Предпросмотр показывается всегда, резервные копии пишутся в системный временный каталог (хранение — 5 запусков / 50 МБ), откат — из отчёта или командой **Откатить последнюю обработку папки**. Файлы, изменённые вручную после прогона, не перезаписываются. Только на десктопе.

### Пресеты

Пресеты задают набор включённых правил одним действием (настройки → блок пресетов).

| Пресет | Что включает |
| --- | --- |
| **Строгая** | Все правила, кроме ёфикатора и рискованных преобразований. |
| **Мягкая** | Только безопасные правила: переносы, служебные слова, частицы, единицы, многоточие, кавычки, ISO-даты и др. |
| **Издательская** | Типографский стиль без мягких переносов, диалоговых тире, ёфикатора и повторов — для вёрстки. |
| **Только переносы** | Все правила выключены, работает только расстановка мягких переносов. |

### Live-режим

Live-режим применяет типографику по мере ввода. По умолчанию он **выключен**.

- Срабатывает после ввода триггерных символов (настраивается) и по `Enter`.
- Намеренно **не расставляет мягкие переносы**, чтобы не мешать редактированию.
- Документные структурные правила (хвостовые пробелы, пустые строки, финальный перевод строки) **не применяются**: live работает по одной строке, иначе эти правила срезали бы только что введённый пробел и вставляли пустую строку.
- `Undo` откатывает изменения всей обработанной строки.
- В защищённых блоках (код, math, frontmatter) обработка не выполняется.

### Обработка вставки

При включённой опции вставляемый текст проходит через пайплайн. Обработка не применяется внутри code, math и frontmatter. По умолчанию выключено.

Пока включён плагин, который сам обрабатывает вставку (Paste Table, NamedLinks, Auto Link Title и подобные), типографика вставки уступает ему, чтобы они не мешали друг другу. За это отвечает опция **Уступать другим плагинам вставки** (включена по умолчанию).

### Пользовательские замены и защиты

В группе **Дополнительно** три отдельных списка (по одному правилу в строке):

| Раздел | Синтаксис | Значение |
| --- | --- | --- |
| **Пользовательские замены** | `текст -> замена` | Литеральная замена. |
| **Пользовательские замены** | `~шаблон/флаги -> замена` | Замена по регулярному выражению (флаги после последнего `/`, напр. `~т\.е\./gi`). |
| **Пользовательские замены** | `#комментарий` | Игнорируется. |
| **Не типографировать (защита)** | `фраза` | Фраза исключается из обработки. |
| **Не типографировать (защита)** | `фраза -> замена` | Принудительная замена. |
| **Свои ё-слова** | `елка -> ёлка` | Добавляет пару в словарь ёфикатора. |

Пример:

```text
# Пользовательские замены
т.е. -> то есть
~\b(США|ОАЭ)\b/gi -> $1
# Защита
все люди
ГОСТ Р
# Свои ё-слова
елка -> ёлка
```

> Правила старого формата (одно поле) переносятся автоматически при первом запуске; старое значение сохраняется в `data.json` для отката.

### Формат символов

Переключатель **Дополнительно → Формат символов переноса и неразрывного пробела**:

- **Unicode** (`\u00A0`, `\u00AD`) — рекомендуется, используется по умолчанию.
- **HTML** (`&nbsp;`, `&shy;`) — только для экспорта в форматы, где нужны HTML-сущности.

### Ёфикатор

- Включается в настройках (**Ёфикатор → Ёфикатор (е → ё)**), по умолчанию выключен.
- **Работает сразу после установки:** базовый компактный словарь (частотное ядро — ~1500 самых нужных ё-слов) сжат gzip и вкомпилирован в `main.js`, поэтому отдельный файл не нужен — это важно для каталога Obsidian, куда попадают только `main.js`, `manifest.json` и `styles.css`.
- **Обновление словаря:** в настройках группы «Ёфикатор» нажмите **Скачать** — плагин возьмёт **полный** `data/yo.json` (~58 000 слов) из репозитория по тегу версии (`raw.githubusercontent.com`) и положит его в `<plugin>/data/yo.json`; файл перекрывает встроенный, а скачанное проверяется по sha256. Адрес можно задать вручную (поле «Адрес словаря», только `https`).
- Кнопка **Удалить словарь** возвращает встроенный словарь.
- Путь к собственному словарю задаётся относительно папки плагина (по умолчанию `data/`); после правки файла — **Перезагрузить**, перезапуск Obsidian не нужен.
- В настройках показывается источник и число слов: встроенный словарь или загруженный файл.

## Справочник настроек

Настройки сгруппированы по назначению. Рискованные правила (меняющие смысл символов или разметку) по умолчанию выключены.

У каждого параметра есть значок **?** — по клику открывается пояснение простым языком и пример. Группы можно сворачивать: клик по заголовку или по шеврону в нём.

| Группа | Назначение | Примеры |
| --- | --- | --- |
| **Переносы** | Мягкие переносы, минимальная длина слова, исключение заголовков. | `ти-по-гра-фи-ка` |
| **Пробелы и склейки** | NBSP для служебных слов, частиц, единиц, чисел, инициалов. | `5 кг`, `стр. 12` |
| **Символы** | Многоточие, пунктуация, стрелки, математические символы (вкл. `×`), `©`, дроби, апостроф, римские цифры. | `...` → `…`, `10 x 5` → `10×5` |
| **Опечатки** | Исправление слов, набранных в неверной раскладке. По умолчанию выключено. | `ghbdtn` → `привет` |
| **Числа и валюта** | Разряды, десятичная запятая, валюты, порядковые, даты, телефоны. | `100 руб.` → `100 ₽` |
| **Кавычки и тире** | Ёлочки, вложенные кавычки, диалоговые тире, диапазоны. | `"a"` → `«a»` |
| **Ёфикатор** | Замена `е → ё` по словарю. | `ещё` |
| **Live-режим** | Автоприменение при вводе и триггерные символы. | — |
| **Вставка текста** | Обработка вставляемого текста; уступает другим плагинам вставки. | — |
| **Дополнительно** | Пользовательские замены, формат символов, превью. | — |

Полный список правил и значений по умолчанию — в [`src/defaults.ts`](src/defaults.ts) и [`src/settings-tab.ts`](src/settings-tab.ts).

## Защита Markdown

Плагин не изменяет содержимое защищённых регионов:

- frontmatter (`--- … ---`);
- fenced code (```` ``` ````, `~~~`) и inline code (`` `…` ``);
- ссылки, wiki-ссылки `[[…]]` и embeds `![[…]]`;
- HTML-теги и HTML-блоки;
- math/KaTeX/MathJax (`$…$`, `$$…$$`);
- callout-маркеры (`> [!note]`);
- таблицы, block-id (`^id`), конструкции Templater;
- пользовательские `!`-защиты.

## Совместимость и ограничения

- **Obsidian** ≥ 1.0.0 (`minAppVersion`), десктоп и мобильные (`isDesktopOnly: false`).
- **Node.js** ≥ 24 требуется только для разработки и сборки; в рантайме плагин работает в Obsidian.
- **Нулевые runtime-зависимости**: Hypher и паттерны переносов встроены в сборку.
- Порядок правил в пайплайне критичен (особенно для NBSP, SHY, кавычек и тире).
- Live-режим намеренно не расставляет мягкие переносы.
- Часть правил (стрелки, math-символы, диалоговые тире, повторы, исправление раскладки, ёфикатор) выключена по умолчанию из-за риска ложных срабатываний.

## Архитектура

Единая точка обработки текста — `processTypographText` в `src/core/processor.ts`. Один и тот же пайплайн используется командами, live-режимом и обработкой вставки.

```mermaid
flowchart LR
    A[Текст] --> B[protect]
    B --> C[toUnicode]
    C --> D[applyPipeline]
    D --> E[fromUnicode]
    E --> F[restore]
    F --> G[Результат]
```

- `main.ts` — жизненный цикл плагина, команды, live/paste, строка состояния, загрузка настроек и локалей.
- `src/typography.ts` — сценарии команд: выбор области, предупреждения, превью, применение.
- `src/core/processor.ts` — пайплайн `protect → toUnicode → applyPipeline → fromUnicode → restore`.
- `src/core/settings.ts` — эффективные настройки для режимов `full`, `hyphens-only`, `typography-only`.
- `src/protect.ts` — маскирование защищённых регионов Markdown/HTML/Math и `!`-фраз.
- `src/transforms/*` — независимые правила `(text, ctx) => { text, count }` и декларативный `PIPELINE`.
- `src/live-protect.ts` — определение многострочных защищённых конструкций для live-режима.
- `src/i18n/*`, `locales/*` — локализация.

Подробная схема слоёв и инварианты — в [`docs/rutypo-skill.md`](docs/rutypo-skill.md), полное дерево файлов — в [`docs/tree.md`](docs/tree.md), план развития реестра правил — в [`docs/rfc-rule-registry.md`](docs/rfc-rule-registry.md).

## Разработка

```bash
pnpm install              # установка зависимостей
pnpm run lint             # oxlint
pnpm run lint:obsidian    # официальный линтер ревью Obsidian (eslint-plugin-obsidianmd)
pnpm run build            # tsc --noEmit + production-сборка в release/
pnpm run dev              # watch-сборка
pnpm run deploy           # копирование сборки в локальный vault (если настроено)
pnpm test                 # unit, интеграционные и snapshot-тесты
pnpm run test:watch       # тесты в watch-режиме
pnpm run test:coverage    # покрытие
pnpm run bench            # бенчмарки
pnpm run fuzz             # fuzz-проверка protect()
pnpm run generate:yo      # пересобрать встроенный базовый словарь (частотное ядро)
pnpm run submission:check # проверка готовности к заявке в Community Plugins
```

### Артефакты релизной сборки

Production-сборка создаёт:

- `release/rutypograph-ob-v.<version>/rutypograph-ob/` — папка плагина (`main.js`, `manifest.json`, `data/yo.json` и `data/LICENSE`);
- `release/rutypograph-ob-v.<version>.zip` — архив с папкой `rutypograph-ob` внутри.

`<version>` берётся из `manifest.json`. Каталог `release/` не коммитится: артефакты собираются и прикрепляются к GitHub Release.

### CI

- `.github/workflows/ci.yml` — lint, type check, тесты, сборка, `submission:check`, короткий fuzz на push/PR.
- `.github/workflows/fuzz.yml` — расширенный fuzz по расписанию.
- `.github/workflows/release.yml` — сборка и публикация GitHub Release по тегу `v*`.

### Как добавить правило

1. Создайте transform в `src/transforms/<name>.ts` с сигнатурой `Transform`.
2. Добавьте запись в `PIPELINE` (`src/transforms/index.ts`) с корректными `name`, `enabledKey`/`alwaysOn` и позицией.
3. Добавьте флаг в `src/types.ts` и значение по умолчанию в `src/defaults.ts`.
4. Добавьте тумблер и локализацию в `src/settings-tab.ts` и `locales/*.json`.
5. Добавьте тесты в `tests/`.

Направление развития — единый реестр правил как источник истины для `PIPELINE`, UI и локалей (см. [`docs/rfc-rule-registry.md`](docs/rfc-rule-registry.md)).

## Структура проекта

```text
.
├── main.ts                # точка входа плагина
├── src/
│   ├── core/              # процессор и режимы настроек
│   ├── transforms/        # правила типографики и PIPELINE
│   ├── protect.ts         # защита разметки
│   ├── format.ts          # Unicode ↔ HTML-сущности
│   ├── live-protect.ts    # защита для live-режима
│   ├── typography.ts      # сценарии команд
│   ├── settings-tab.ts    # UI настроек
│   ├── i18n/              # локализация
│   ├── generated/         # сгенерированный компактный словарь ёфикатора
│   └── vendor/, patterns/ # переносы (Hypher + паттерны)
├── locales/               # исходники переводов (компилируются в main.js)
├── data/                  # yo.json — полный словарь ёфикатора (источник ассета)
├── tests/                 # тесты
├── scripts/               # сборка, деплой, fuzz, проверка заявки
└── docs/                  # документация проекта
```

Полное дерево с назначением каждого файла — [`docs/tree.md`](docs/tree.md).

## Решение проблем

**Плагин не появился в списке.**
Убедитесь, что папка называется `rutypograph-ob` (совпадает с `id` в `manifest.json`) и лежит в `<vault>/.obsidian/plugins/`. Включите Community plugins и перезапустите Obsidian.

**Ёфикатор не работает.**
Включите опцию в настройках; встроенный словарь должен загрузиться сразу (в статусе — «Встроенный словарь»). Если используете свой файл — проверьте, что `data/yo.json` доступен, или укажите корректный путь.

**Live-режим не срабатывает.**
Проверьте, что режим включён, и что ввод завершается одним из триггерных символов. В защищённых блоках обработка не выполняется по замыслу.

**Изменения затронули код или формулы.**
Убедитесь, что блоки кода, math и frontmatter закрыты корректно — незакрытый блок не распознаётся как защищённый.

**Пропали настройки после обновления.**
Настройки хранятся в `data.json` плагина; новые поля автоматически получают значения по умолчанию.

## Участие в разработке

1. Форкните репозиторий и создайте ветку: `git checkout -b feature/my-feature`.
2. Установите зависимости: `pnpm install --frozen-lockfile`.
3. Внесите изменения и добавьте тесты.
4. Проверьте: `pnpm run lint && pnpm test && pnpm run build`.
5. Откройте pull request с описанием изменений и мотивацией.

Пожалуйста, сохраняйте публичное поведение и формат настроек, если изменение не заявлено явно. Для новых правил и локалей прилагайте тесты.

## Лицензия

- **Код плагина** — MIT, см. [`LICENSE`](LICENSE).
- **Словари** (`data/`) — GNU GPL v3, см. [`data/LICENSE`](data/LICENSE).
- **Паттерны переносов и Hypher** — MIT, см. [`src/patterns/LICENSE`](src/patterns/LICENSE) и [`src/vendor/hypher/LICENSE`](src/vendor/hypher/LICENSE).

## Благодарности

- [Hypher](https://github.com/bramstein/hypher) и [hyphenation.ru](https://github.com/bramstein/hyphenation) — движок и паттерны переносов.
- [hyphenation/tex-hyphen](https://github.com/hyphenation/tex-hyphen) — источник русских паттернов.
- Авторы словаря ёфикатора (Eugene Minkovskii, Alexander Krotov) — `data/yo.json`.
- Дмитрию Булгакову [](https://github.com/dbul7) за его вклад .
- Сообществу Obsidian — платформа и API плагинов.
