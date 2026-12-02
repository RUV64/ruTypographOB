# ruTypographOB

[Русский](README.md) · **English**

Russian typography plugin for [Obsidian](https://obsidian.md): soft hyphens, non-breaking spaces, guillemet quotes, dashes, number/date/currency formatting, a yoficator, live mode, and paste handling — with protection for Markdown, code, and math.

[![Obsidian](https://img.shields.io/badge/Obsidian-%E2%89%A51.0.0-7C3AED?logo=obsidian&logoColor=white)](https://obsidian.md)
[![Version](https://img.shields.io/badge/version-2.3.7-blue)](CHANGELOG.md)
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
- **Symbols** — ellipsis, repeated punctuation, arrows, math symbols, `©`/`™`/`®`, fractions, apostrophe, Roman numerals, word repetitions, and spacing after punctuation.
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

1. Download the release zip archive (or build the project from source, see [Development](#development)).
2. Unpack the archive and copy the `rutypograph-ob` folder into `<vault>/.obsidian/plugins/`.
3. In Obsidian, open **Settings → Community plugins**, refresh the list, and enable **ruTypographOB**.

The plugin folder only needs `main.js` and `manifest.json`: translations and the built-in yoficator dictionary are compiled into `main.js`. A `data/yo.json` file appears if you update the dictionary from settings; the full dictionary is also included in the release archive.

### From source

```bash
git clone https://github.com/RUV64/ruTypographOB.git
cd ruTypographOB
npm ci
npm run build
```

The build output appears in `release/rutypograph-ob-v.<version>/rutypograph-ob/`. Copy it into `<vault>/.obsidian/plugins/rutypograph-ob/`. If `scripts/deploy.mjs` is configured, use `npm run deploy` or `npm run build:deploy`.

### Build requirements

- Node.js ≥ 24
- npm ≥ 9
- `zip` (optional; `python3 -m zipfile` is used when `zip` is unavailable)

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

The live-mode state is shown in the status bar; clicking it also toggles the mode.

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
- `Undo` reverts changes to the whole processed line.
- No processing happens inside protected blocks (code, math, frontmatter).

### Paste handling

When enabled, pasted text goes through the pipeline. Processing is not applied inside code, math, or frontmatter. Off by default.

### Custom replacements and protections

Enable **Advanced → Custom replacements** and fill in the rule list — one rule per line:

| Syntax | Meaning |
| --- | --- |
| `text -> replacement` | Literal replacement (recommended separator). |
| `text \| replacement` | Literal replacement (legacy separator). |
| `/pattern/flags -> replacement` | Regular-expression replacement. |
| `/pattern/flags \| replacement` | Same via `\|` (careful with alternation `\|` inside the pattern). |
| `!phrase` | Protection: the phrase is excluded from processing. |
| `#comment` | Ignored. |

Example:

```text
# greeting
/здравствуй(те)?/gi -> привет
т.е. -> то есть
!все люди
```

### Symbol format

The **Advanced → Format of hyphen and non-breaking-space characters** switch:

- **Unicode** (`\u00A0`, `\u00AD`) — recommended, used by default.
- **HTML** (`&nbsp;`, `&shy;`) — only for export to formats that need HTML entities.

### Yoficator

- Enabled in settings (**Yoficator → Yoficator (е → ё)**), off by default.
- **Works right after installation:** a compact dictionary (~58,000 words) is gzip-compressed and compiled into `main.js`, so no separate file is needed. This matters for the Obsidian directory, which only installs `main.js`, `manifest.json`, and `styles.css`.
- **Updating the dictionary:** in the Yoficator settings group click **Download** — the plugin fetches `data/yo.json` from the repository at the version tag (`raw.githubusercontent.com`) and saves it to `<plugin>/data/yo.json`, which overrides the built-in dictionary; the download is verified by sha256. You can set the URL manually (the “Dictionary URL” field; `https` only).
- **Remove dictionary** resets to the built-in one.
- A custom dictionary path is relative to the plugin folder (default `data/`); after editing the file click **Reload** — no Obsidian restart required.
- Settings show the source and word count: built-in dictionary or downloaded file.

## Settings reference

Settings are grouped by purpose. Risky rules (those that change the meaning of symbols or break markup) are off by default.

| Group | Purpose | Examples |
| --- | --- | --- |
| **Hyphens** | Soft hyphens, minimum word length, heading exclusion. | `ти-по-гра-фи-ка` |
| **Spaces and joins** | NBSP for function words, particles, units, numbers, initials. | `5 кг`, `стр. 12` |
| **Symbols** | Ellipsis, punctuation, arrows, `©`, fractions, apostrophe, Roman numerals. | `...` → `…` |
| **Numbers and currency** | Digit grouping, decimal comma, currencies, ordinals, dates, phones. | `100 руб.` → `100 ₽` |
| **Quotes and dashes** | Guillemets, nested quotes, dialogue dashes, ranges. | `"a"` → `«a»` |
| **Yoficator** | `е → ё` replacement using the dictionary. | `ещё` |
| **Live mode** | Automatic processing while typing and trigger characters. | — |
| **Paste** | Processing of pasted text. | — |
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
- Some rules (arrows, math symbols, dialogue dashes, repetitions, yoficator) are off by default due to the risk of false positives.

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
npm ci                   # install dependencies
npm run lint             # oxlint
npm run build            # tsc --noEmit + production build into release/
npm run dev              # watch build
npm run deploy           # copy the build into a local vault (if configured)
npm test                 # unit, integration, and snapshot tests
npm run test:watch       # tests in watch mode
npm run test:coverage    # coverage
npm run bench            # benchmarks
npm run generate:yo      # regenerate the built-in compact yoficator dictionary
npm run fuzz             # fuzz check of protect()
npm run submission:check # Community Plugins readiness check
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
2. Install dependencies: `npm ci`.
3. Make your changes and add tests.
4. Verify: `npm run lint && npm test && npm run build`.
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
- The Obsidian community — the platform and the plugin API.
