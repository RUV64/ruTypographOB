---
name: rutypo-skill
description: Навык для разработки, рефакторинга и сопровождения TypeScript-плагина Obsidian ruTypographOB (ruhypher): архитектура, пайплайн типографики, защита разметки, режимы, i18n, добавление правил и тестирование без изменения поведения и публичного API.
---

# ruTypographOB — проектный навык

## Когда использовать
Используй этот навык при работе с репозиторием ruTypographOB (`rutypograph-ob`), когда нужно:
- понять архитектуру и границы ответственности модулей;
- добавить/изменить правило типографики, настройку, команду или UI-поведение;
- отлаживать live/paste/preview/confirm-потоки;
- править защиту Markdown/Obsidian/HTML/Math или нормализацию NBSP/SHY;
- обновлять локализацию, тесты, документацию или сборку;
- проводить рефакторинг с сохранением поведения, порядка пайплайна и совместимости настроек.

## Обзор проекта
- **Тип:** плагин Obsidian для типографики русского текста (TypeScript).
- **Входная точка:** `main.ts` (`RuTypographOBPlugin`).
- **Ключевые возможности:** мягкие переносы (Hypher + русские паттерны), NBSP-склейки, кавычки/тире/символы/числа/даты/валюта/дроби, ёфикатор, пользовательские замены, live-режим, обработка вставки, пресеты, локализация (ru, en, be, uk, de, zh-CN, fr).
- **Зависимости рантайма:** отсутствуют (vendor `src/vendor/hypher`, паттерны в `src/patterns`).
- **Тесты:** Vitest (`tests/**/*.test.ts`), есть property/snapshot/real-notes/bench/fuzz-сценарии.

## Архитектура и границы ответственности

### 1. UI / платформа Obsidian
- `main.ts` — жизненный цикл, загрузка настроек/локалей/словаря, регистрация команд и событий (`editor-change`, `editor-paste`), статус-бар, live/paste-обработка, делегирование в ядро.
- `src/settings-tab.ts` — вкладка настроек, пресеты, UI-переключатели.
- `src/preview-modal.ts`, `src/confirm-modal.ts`, `src/welcome-modal.ts` — модальные окна.
- `src/editor.ts` — замена содержимого редактора через `replaceRange` (сохранение undo-поведения).
- **Правило:** UI-слой не содержит правил типографики и не дублирует текстовый пайплайн.

### 2. Оркестрация применения к редактору
- `src/typography.ts` — сценарии команд: выбор области (выделение/весь файл), no-op/notice, preview/confirm, применение результата, `removeAllTypography`.
- Использует `processTypographText` из ядра и не реализует собственный `protect/pipeline/restore`.
- `TypographyMode` реэкспортируется для совместимости.

### 3. Ядро обработки текста (чистая оркестрация)
- `src/core/processor.ts` — **единая точка** выполнения:
  1. `protect(text, customReplacements)`
  2. `toUnicode(masked)`
  3. вычисление эффективных настроек (`mode` / `skipHyphens`)
  4. `applyPipeline(...)`
  5. `fromUnicode(..., useUnicodeEntities)`
  6. `restore(...)`
  Возвращает `{ text, stats }`.
- `src/core/settings.ts` — `getEffectiveSettingsForMode(mode)` и `PIPELINE_TOGGLE_KEYS` (производные от `PIPELINE`), без мутации исходных настроек.
- **Правило:** общее поведение команд, live и paste должно идти через ядро, а не через копипасту шагов пайплайна.

### 4. Домен типографики (чистые правила)
- `src/transforms/index.ts` — декларативный `PIPELINE` (порядок критичен) и `applyPipeline`.
- `src/transforms/*.ts` — отдельные трансформации: `(text, ctx) => { text, count }`.
  - `ctx`: `{ settings, hypher, yoDictionary }`.
  - Примеры: `quotes`, `dashes`, `spaces`, `joins`, `numbers`, `symbols`, `extended-nbsp`, `hyphens`, `yo`, `custom`, `fractions`.
- `src/protect.ts` — маскирование защищённых регионов (frontmatter, fenced/inline code, ссылки/wiki/embeds, HTML, теги, block-id/callout/таблицы, math при включении, пользовательские `!`-фразы и `!фраза -> замена`, санитизация пользовательских PUA) и безопасный `restore`.
- `src/format.ts` — нормализация `&nbsp;/&shy;/&NBSP;` ↔ `\u00A0/\u00AD`.
- `src/live-protect.ts` — вычисление multi-line защищённых строк (frontmatter, fenced code, block math) для live-режима.
- `src/constants.ts` — `NBSP`, `SHY`.

### 5. Инфраструктура, типы, утилиты, ресурсы
- `src/utils/regex.ts` — `escapeRegex`, `patternWithFlexibleSpaces` (единая семантика экранирования/фраз).
- `src/types.ts` — `RushyfenSettings`, `Transform*`, `StatEntry`, `YoDictionaryStatus`, ключи тумблеров.
- `src/defaults.ts` — `DEFAULT_SETTINGS` (контракт дефолтов и opt-in/opt-out поведения).
- `src/dictionaries.ts` — разбор и загрузка `yo.json` через `vault.adapter` (`parseYoDictionary`).
- `src/yo-builtin.ts`, `src/generated/yo-compact.ts` — встроенный компактный словарь ёфикатора (работает без файла).
- `src/yo-download.ts` — загрузка словаря из сети по кнопке в настройках.
- `src/hyphenator.ts`, `src/vendor/hypher/*`, `src/patterns/*` — движок переносов и паттерны.
- `src/i18n/index.ts`, `locales/{ru,en,be,uk,de,zh-CN,fr}.json` — локализация (`t`); JSON компилируются в `main.js`, отдельные файлы на диске не нужны.

## Потоки выполнения
- **Команды редактора:** `applyTypography(host, editor, mode)` → `processTypographText(..., { mode })` → preview (кроме `hyphens-only`/отключённого) → замена в редакторе.
- **Live (`editor-change`):** защита multi-line (`computeProtectedLines`), обработка текущей строки/триггера, без мягких переносов (`skipHyphens: true`), без рекурсивного срабатывания при программной замене.
- **Paste (`editor-paste`):** опционально (`enablePasteTypograph`), с учётом защищённых контекстов; использует общий процессор. Уступает другим плагинам вставки (`pasteRespectOtherPlugins`, `src/paste-conflicts.ts`) и не перехватывает событие, если его уже обработали (`evt.defaultPrevented`).
- **Удаление типографики:** `removeAllTypography` убирает NBSP/SHY и HTML-сущности после подтверждения.

## Как безопасно добавить или изменить правило

### Чек-лист
1. **Transform:** создать/обновить `src/transforms/<rule>.ts`.
   - Сигнатура `Transform = (text, ctx) => TransformResult`.
   - Сохранять идемпотентность, аккуратно считать `count`, не ломать markdown/код/формулы (они должны быть защищены до пайплайна; но регексы всё равно должны быть точными).
2. **Пайплайн:** экспортировать и добавить запись в `PIPELINE` в `src/transforms/index.ts`.
   - Указать `name` (для статистики/preview), `enabledKey` или `alwaysOn`.
   - **Выбрать корректную позицию**: порядок влияет на результат (NBSP/кавычки/тире/числа/очистка пробелов и т.д.).
3. **Настройки и типы:** обновить `src/types.ts` (`RushyfenSettings`, при необходимости `TransformToggleKey`) и `src/defaults.ts`.
4. **UI и i18n:** добавить тумблер/описание в `src/settings-tab.ts`, ключи в `locales/ru.json` и во все остальные `locales/*.json` (наборы ключей должны совпадать).
5. **Интеграция:** при необходимости учесть режимы (`core/settings.ts` использует ключи пайплайна автоматически для toggle-правил) и особые потоки (live/paste).
6. **Тесты:** добавить unit-тесты transform, обновить/добавить интеграционные сценарии, проверить отсутствие регрессий.

### Важные инварианты
- Правило, которое обязано работать в режиме `hyphens-only`, нельзя регистрировать через `enabledKey`: режим обнуляет все ключи из `PIPELINE_TOGGLE_KEYS`. Такое правило регистрируют как `alwaysOn: true` и проверяют собственный флаг внутри transform; сам флаг не добавляют в `TransformToggleKey`.
- Не менять публичное поведение и формат настроек без явной причины и миграции.
- `protect/restore` должны быть обратимыми для защищённых фрагментов.
- Нормализация: внутри пайплайна работаем с unicode-символами (`\u00A0/\u00AD`), формат вывода определяется `fromUnicode/useUnicodeEntities`.
- Live-режим не ставит мягкие переносы.
- Некоторые правила намеренно opt-in из-за риска ложных срабатываний (см. `DEFAULT_SETTINGS`).
- Строки UI — через `t(...)`; имена команд в палитре обновляются после перезагрузки плагина.

### Пример: опция «Не переносить слова в заголовках»
- Настройка `enableNoHyphensInHeadings` (по умолчанию выключена) лежит в блоке переносов; тумблер — в группе `settings.groups.hyphens`, ключи `settings.hyphens.noHeadings.*` добавлены во все три локали.
- `src/utils/headings.ts` (`isHeadingLine` для ATX, `headingLineFlags` для ATX + Setext) — единое распознавание h1..h6, включая цитаты и списки. Поддерживаются оба диалекта: `# …` и текст с подчёркиванием `===` / `---`. `#тег`, код, таблицы и frontmatter не распознаются; горизонтальная линия после пустой строки не считается заголовком.
- `addSoftHyphens` пропускает заголовки, когда опция включена; `stripHeadingSoftHyphens` удаляет уже стоящие SHY. Очистка стоит последней в `PIPELINE`, поэтому убирает переносы и из пользовательских замен, и зарегистрирована как `alwaysOn`.
- Защищённый код внутри заголовка не трогается: `protect` заменяет его плейсхолдером до пайплайна и возвращает при `restore`.

## Команды разработки и проверки
```bash
pnpm install
pnpm run lint         # oxlint
pnpm run lint:obsidian # официальный линтер ревью Obsidian (eslint-plugin-obsidianmd)
pnpm run dev          # watch build
pnpm run build        # tsc + production bundle
pnpm test             # vitest run (tests)
pnpm run test:watch
pnpm run test:coverage
pnpm run bench        # benchmarks
pnpm run fuzz         # fuzz protect/invariants
```

Полезные проверки перед завершением изменений:
- затронутые unit/integration тесты и существующие контракты (`tests/pipeline`, `protect`, `integration`, `typography`, `format`, `live-protect`);
- идемпотентность и отсутствие изменений в защищённых регионах;
- корректность для `full`, `hyphens-only`, `typography-only`, live и paste.

## Структура (основное)
- `main.ts` — плагин Obsidian
- `src/core/` — `processor.ts`, `settings.ts`
- `src/transforms/` — правила и `PIPELINE`
- `src/protect.ts`, `src/format.ts`, `src/live-protect.ts`, `src/typography.ts`, `src/editor.ts`
- `src/settings-tab.ts`, `src/*-modal.ts`
- `src/utils/`, `src/types.ts`, `src/defaults.ts`, `src/constants.ts`
- `src/i18n/`, `locales/`, `data/`, `src/vendor/`, `src/patterns/`
- `tests/`, `scripts/`

## Практические советы по рефакторингу
- Сначала фиксируй поведение тестами/контрактами, затем меняй структуру.
- Выносить общую оркестрацию — в `core/*`, UI — в `typography.ts`/модалки, правила — в `transforms/*`.
- Устранять дублирование через утилиты/единые функции только при эквивалентной семантике.
- При любых изменениях пайплайна проверяй порядок, режимы, защиту и формат вывода.
