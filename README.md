# ruTypographOB

Типографский плагин для русского текста в [Obsidian](https://obsidian.md): мягкие переносы, неразрывные пробелы, кавычки-«ёлочки», тире, форматирование чисел/дат/валют, ёфикатор, live-режим и обработка вставки.

> Проект: TypeScript (Obsidian Plugin API).  
> Текущая ветка рефакторинга подготовлена в папке `~/Документы/rutypograf`.

## Возможности

- **Переносы:** мягкие переносы (`\u00AD`) на основе Hypher + русских паттернов; опция «Не переносить слова в заголовках» (h1–h6, ATX и Setext) с удалением уже имеющихся переносов.
- **Пробелы и склейки:** служебные слова, частицы, адреса, ссылки, единицы, числа, инициалы и др. через NBSP.
- **Символы:** многоточие, пунктуация, стрелки, мат. символы, ©/™/®, дроби, апостроф, римские цифры, повторы, пробелы после знаков.
- **Числа и валюта:** разряды, десятичная запятая, валюты, порядковые, ISO-даты, телефоны, `млн/млрд`.
- **Кавычки и тире:** вложенные `«… „…“ …»`, диалоговые тире, диапазоны/дефисные конструкции.
- **Защита разметки:** frontmatter, fenced/inline code, ссылки, wiki/embeds, HTML, теги, math/KaTeX/MathJax, callout-маркеры, таблицы, block-id, Templater.
- **Режимы применения:** весь документ/выделение, только переносы, типографика без переносов, live-режим, обработка вставки.
- **Дополнительно:** пользовательские замены/защиты, пресеты настроек, словарь ёфикатора, локализация (ru, en, be, uk, de, zh-CN, fr).

## Архитектура после рефакторинга

Рефакторинг направлен на разделение ответственности, устранение дублирования и упрощение добавления новых правил без изменения поведения.

### Слои и модули

- **UI / интеграция с Obsidian**
  - `main.ts` — регистрация команд/событий, жизненный цикл плагина, live/paste обработчики, статус-бар, загрузка настроек/локалей/словаря.
  - `src/settings-tab.ts`, `src/preview-modal.ts`, `src/confirm-modal.ts`, `src/welcome-modal.ts` — UI.
  - `src/editor.ts` — безопасная замена содержимого редактора (через `replaceRange`, с сохранением undo).

- **Оркестрация применения типографики**
  - `src/typography.ts` — сценарии команд редактора: выбор области (выделение/файл), предупреждения, превью, подтверждения, применение результата.
  - `src/core/processor.ts` — **единая точка** выполнения текстового пайплайна: `protect → toUnicode → applyPipeline → fromUnicode → restore`.
  - `src/core/settings.ts` — вычисление эффективных настроек по режиму (`full`, `hyphens-only`, `typography-only`) на основе ключей пайплайна.

- **Домен/пайплайн трансформаций (чистая логика)**
  - `src/protect.ts` — маскирование защищённых регионов Markdown/HTML/Obsidian/Math и пользовательских `!`-фраз.
  - `src/format.ts` — нормализация `&nbsp;/&shy;` ↔ `\u00A0/\u00AD`.
  - `src/transforms/*` — независимые transform-функции (`(text, ctx) => { text, count }`).
  - `src/transforms/index.ts` — декларативный `PIPELINE` (порядок критичен) + `applyPipeline`.
  - `src/live-protect.ts` — определение multi-line защищённых строк для live-режима.
  - `src/constants.ts` — общие символы (`NBSP`, `SHY`).

- **Инфраструктура и ресурсы**
  - `src/dictionaries.ts` — загрузка `yo.json` через `vault.adapter`.
  - `src/hyphenator.ts`, `src/vendor/hypher/*`, `src/patterns/*` — переносы.
  - `src/i18n/*`, `locales/*` — локализация (ru, en, be, uk, de, zh-CN, fr).

- **Общие типы/конфигурация/утилиты**
  - `src/types.ts`, `src/defaults.ts`.
  - `src/utils/regex.ts` — общие утилиты экранирования/шаблонов RegExp (устранение дублирования).

### Ключевые изменения рефакторинга

- Устранено дублирование логики `protect/normalize/apply/restore` между командами (`typography.ts`) и live/paste (`main.ts`) — теперь используется `processTypographText`.
- Логика режимов вынесена в `core/settings.ts` и строится от `PIPELINE` (меньше хрупких ручных перечислений).
- Вынесены общие regex-утилиты, используемые в `protect.ts`, `transforms/custom.ts`, `transforms/yo.ts`.
- Публичное поведение и API сохранены (команды, режимы, порядок пайплайна, формат настроек).

## Как добавить новое правило

1. Создать transform в `src/transforms/<name>.ts` с сигнатурой `Transform`.
2. Экспортировать его и добавить запись в `PIPELINE` в `src/transforms/index.ts` (с правильным `name`, `enabledKey`/`alwaysOn` и позицией в порядке).
3. Добавить флаг в `src/types.ts` (`RushyfenSettings` и `TransformToggleKey`) и дефолт в `src/defaults.ts`.
4. При необходимости добавить UI-тумблер/описание в `src/settings-tab.ts` и локализацию в `locales/*`.
5. Добавить/обновить тесты (`tests/` и/или `newtests/`).

## Разработка

### Требования
- Node.js >= 24
- npm >= 9

### Установка через BRAT (до публикации в Community Plugins)
1. Установите плагин [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. В настройках BRAT: **Add Beta plugin** → `https://github.com/RUV64/ruTypographOB.git`.
3. Включите `ruTypographOB` в списке плагинов Obsidian.

После одобрения PR в `obsidianmd/obsidian-releases` плагин можно будет ставить из Community Plugins.

### Установка и сборка
```bash
npm install
npm run build      # typecheck + production build (версионированные артефакты в release/)
npm run dev        # watch/esbuild dev mode
npm run deploy     # копирование собранного плагина в локальный Obsidian vault (если настроен)
```

### Артефакты релизной сборки
При production-сборке создаются:
- `release/rutypograph-ob-v.<version>/rutypograph-ob/` — папка плагина (`main.js`, `manifest.json`, `data/`, `locales/`, `styles.css` при наличии)
- `release/rutypograph-ob-v.<version>.zip` — zip-архив, внутри которого находится папка `rutypograph-ob`

`<version>` берётся из `manifest.json`.

### Тесты
```bash
npm test                 # vitest run (tests/**/*.test.ts, newtests/**/*.test.ts)
npm run test:watch
npm run test:coverage
```

Новые тесты рефакторинга расположены в `newtests/` и покрывают:
- ядро (`core/processor`, `core/settings`, `utils/regex`);
- защиту/нормализацию/live-защиту (`protect`, `format`, `live-protect`);
- ключевые группы трансформаций и их интеграцию;
- оркестрацию команд (`applyTypography`/`removeAllTypography`) в мок-окружении Obsidian.

## Структура проекта (основное)

- `main.ts` — точка входа плагина
- `src/core/` — единый процессор и режимы настроек
- `src/transforms/` — правила типографики и пайплайн
- `src/utils/headings.ts` — распознавание заголовков ATX и Setext
- `src/protect.ts`, `src/format.ts`, `src/live-protect.ts` — защита и нормализация текста
- `src/typography.ts`, `src/editor.ts` — применение к редактору
- `src/settings-tab.ts`, `src/*-modal.ts` — UI
- `src/i18n/`, `locales/` — локализация (ru, en, be, uk, de, zh-CN, fr)
- `tests/` — существующие тесты
- `newtests/` — новые тесты рефакторинга

## Совместимость и ограничения

- Поведение и публичный API плагина сохранены; изменения носят структурный характер.
- Порядок правил в пайплайне критичен для корректности (особенно для NBSP/SHY/кавычек/тире).
- Live-режим намеренно работает без мягких переносов.
- Некоторые правила по умолчанию выключены из-за риска ложных срабатываний (см. `src/defaults.ts`).

## Лицензия

MIT (см. `LICENSE` в корне репозитория; также `src/patterns/LICENSE` и `src/vendor/hypher/LICENSE` для встроенных паттернов).
