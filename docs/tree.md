# Дерево проекта

Назначение файлов и каталогов. Формат: `путь — назначение`.

```text
.
├── CHANGELOG.md — история изменений (Keep a Changelog, SemVer)
├── data — данные, поставляемые вместе с плагином
│   ├── LICENSE — GPL-3.0 на словари (E. Minkovskii, A. Krotov)
│   └── yo.json — полный словарь ёфикатора (е → ё)
├── data.json — данные Obsidian: сохранённые настройки плагина (runtime)
├── docs — проектная документация и вспомогательные данные
│   ├── community-plugins-submission.md — чек-лист и заявка в каталог Obsidian
│   ├── ai_history.md — журнал сессии разработки релиза 3.0
│   ├── omographs.txt — список омографов для проверки ёфикации
│   ├── _config.yml — конфиг сайта документации (Jekyll)
│   ├── distribution.md — дистрибуция и релизы
│   ├── index.md — главная страница сайта документации
│   ├── invisible-chars.md — образец подсветки: по одному символу каждого вида
│   ├── vlt-recommends.md — интеграция с vl-tools: статус и детали (уровень 1)
│   ├── mobile-checklist.md — чек-лист мобильной совместимости
│   ├── rfc-rule-registry.md — RFC 0001: реестр правил и план релиза 2.5.0
│   ├── rules.md — каталог правил (генерируется из реестра)
│   ├── rutypo-skill.md — проектный навык: архитектура, правила, тесты
│   ├── tree.md — это дерево файлов с назначением
│   └── yo-small.json — компактный пример словаря ёфикатора
├── esbuild.config.mjs — сборка бандла, копирование статики и zip-релиза (fflate)
├── future-plans.md — планы развития, техдолг и открытые вопросы
├── next_plans_after_3.0.md — что осталось после 3.0 (задачи и техдолг)
├── LICENSE — MIT-лицензия проекта
├── locales — исходники переводов интерфейса (плоские JSON-ключи; компилируются в main.js)
│   ├── be.json — белорусский
│   ├── de.json — немецкий
│   ├── en.json — английский
│   ├── fr.json — французский
│   ├── ru.json — русский (эталон набора ключей и типа MessageKey)
│   ├── uk.json — украинский
│   └── zh-CN.json — упрощённый китайский
├── main.ts — точка входа: настройки, команды, события, статус-бар, live/paste
├── manifest.json — манифест Obsidian: id, версия, minAppVersion, описание
├── package.json — метаданные пакета и скрипты сборки/тестов/fuzz/bench
├── pnpm-lock.yaml — зафиксированные версии зависимостей
├── phase2b-7.md — подробный план фаз 2b–7 релиза 2.5.0
├── README.md — двуязычная документация (EN сверху, RU в конце)
├── release — генерируемые артефакты релиза (не коммитятся)
│   ├── rutypograph-ob-v.2.3.8 — распакованная сборка версии 2.3.8
│   │   └── rutypograph-ob — содержимое для папки плагина в vault
│   │       ├── data — копия data/ для поставки
│   │       │   ├── LICENSE — GPL-3.0 на словари
│   │       │   └── yo.json — словарь ёфикатора
│   │       ├── LICENSE — MIT-лицензия проекта
│   │       ├── main.js — собранный бандл плагина (включая локали)
│   │       └── manifest.json — манифест сборки
│   └── rutypograph-ob-v.2.3.8.zip — архив релиза
├── requirements.txt — требования к окружению (Node/pnpm/утилиты), не pip
├── scripts — вспомогательные скрипты
│   ├── deploy.mjs — деплой сборки в vault Obsidian
│   ├── escape-fixtures.mjs — зеркала фикстур с \uXXXX (для ревью невидимых символов)
│   ├── review-snapshots.mjs — ревью изменений снапшотов (построчный diff)
│   ├── lib — общие модули скриптов
│   │   └── escape.mjs — экранирование не-ASCII в \uXXXX
│   ├── fuzz-protect.ts — fuzz-тесты roundtrip protect()
│   ├── generate-patterns.mjs — генерация patterns/ru.json из TeX
│   ├── generate-yo-bundle.mjs — генерация частотного ядра src/generated/yo-compact.ts
│   ├── i18n-report.mjs — отчёт по локалям (паритет ключей)
│   ├── release-notes.mjs — тело релиза из CHANGELOG.md
│   ├── i18n-template.mjs — генератор шаблона новой локали
│   └── validate-submission.mjs — проверка готовности заявки в Community Plugins
├── spec — спека и conformance-фикстуры (формат «in/out», по мотивам polytypo)
│   ├── README.md — формат фикстур и инварианты
│   └── fixtures — эталоны по локали
│       ├── ru.json — кейсы (литеральные символы)
│       └── ru.escaped.json — зеркало с \uXXXX (генерируется)
├── src — исходный код плагина
│   ├── changelog.ts — заметки о выпусках для окна «Что нового»
│   ├── confirm-modal.ts — модалка подтверждения деструктивных действий
│   ├── constants.ts — NBSP, SHY и другие общие символы пайплайна
│   ├── core — ядро обработки без UI
│   │   ├── index.ts — публичный headless-API (задел на @rutypograph/core)
│   │   ├── processor.ts — processTypographText: protect → normalize → pipeline → restore
│   │   ├── formats.ts — режимы html/yaml: правила только по «прозе»
│   │   ├── locale.ts — явная локаль ядра (SUPPORTED_LOCALES/resolveLocale)
│   │   └── settings.ts — эффективные настройки по режиму и ключи пайплайна
│   ├── defaults.ts — DEFAULT_SETTINGS: значения по умолчанию для всех настроек
│   ├── dictionaries.ts — загрузка yo.json через vault.adapter
│   ├── editor.ts — replaceEditorContent: замена с сохранением undo
│   ├── format.ts — toUnicode/fromUnicode: NBSP/SHY ↔ HTML-сущности
│   ├── generated — сгенерированный компактный словарь ёфикатора
│   │   └── yo-compact.ts — частотное ядро словаря ёфикатора (коммитится)
│   ├── hyphenator.ts — создание Hypher с русскими паттернами
│   ├── i18n — локализация
│   │   └── index.ts — бандлы локалей (компилируются в main.js), detect/resolve/setLocale, t()
│   ├── live — CM6-декорации: невидимые символы и подсказки (invisible*, hints*)
│   ├── live-protect.ts — computeProtectedLines для live-режима
│   ├── patterns — паттерны переносов
│   │   ├── index.ts — экспорт RUSSIAN_PATTERNS
│   │   ├── LICENSE — MIT на паттерны hyphenation.ru
│   │   └── ru.json — TeX-паттерны русского переноса
│   ├── preview-modal.ts — превью: diff, статистика, «больше не показывать»
│   ├── profiles.ts — профили заметок из frontmatter (preset/off)
│   ├── protect.ts — маскирование защищённых Markdown/HTML/Obsidian/math-регионов
│   ├── rules — реестр правил: types, registry, ui, presets, doc, help
│   ├── preview — diff для превью (LCS, пословные сегменты)
│   ├── batch — пакетная обработка папки: collect, run, manifest, rollback, модалки
│   ├── modals — модальные окна (справка, импорт/экспорт настроек, диагностика)
│   ├── paste-conflicts.ts — плагины-обработчики вставки, которым уступает paste-типографика
│   ├── settings-tab.ts — вкладка настроек: группы, пресеты, выбор языка
│   ├── settings-transfer.ts — импорт/экспорт настроек (JSON)
│   ├── vl-tools.ts — публикация провайдера кнопок в панель `vl-tools` (VL-контракт, уровень 1)
│   ├── transforms — правила типографики (чистые функции)
│   │   ├── custom.ts — пользовательские замены (regex/plain, `->` и `|`)
│   │   ├── dashes.ts — диалоговые тире и расширенные дефисные конструкции
│   │   ├── extended-nbsp.ts — расширенные NBSP: инициалы, §, единицы, компании
│   │   ├── fractions.ts — полный набор дробей Unicode (17), подключён в PIPELINE
│   │   ├── headings.ts — удаление мягких переносов из заголовков
│   │   ├── hyphens.ts — addSoftHyphens: расстановка SHY через Hypher
│   │   ├── nb-hyphen.ts — неразрывный дефис (U+2011)
│   │   ├── hyphen-u2010.ts — «настоящий» дефис (U+2010)
│   │   ├── figure-dash.ts — цифровое тире (U+2012)
│   │   ├── minus.ts — знак минус (U+2212)
│   │   ├── index.ts — декларативный PIPELINE и applyPipeline со статистикой
│   │   ├── joins.ts — склейки служебных слов, частиц, единиц и ссылок через NBSP
│   │   ├── numbers.ts — числа, разряды, валюты, порядковые, ISO-даты, телефоны
│   │   ├── quotes.ts — кавычки с вложенностью и поддержкой live-режима
│   │   ├── spaces.ts — схлопывание пробелов с сохранением Markdown-структуры
│   │   ├── structural.ts — структурные правила: пробелы, пустые строки, финальный \n, заголовки
│   │   ├── symbols.ts — многоточие, пунктуация, стрелки, math, ©/™, римские, BOM
│   │   ├── yo.ts — ёфикатор по словарю
│   │   └── yo-context.ts — контекстные фразы ёфикатора (все → всё)
│   ├── types.ts — общие типы и интерфейсы (только декларации)
│   ├── typography.ts — оркестратор режимов: hyphens-only/full/typography-only
│   ├── utils — общие утилиты
│   │   ├── headings.ts — распознавание заголовков ATX/Setext
│   │   └── regex.ts — escapeRegex и patternWithFlexibleSpaces
│   ├── vendor — вендорные зависимости
│   │   └── hypher — Hypher 0.2.5 (MIT), переносы по Ляну
│   │       ├── index.ts — реализация алгоритма Hypher
│   │       └── LICENSE — MIT
│   ├── visible.ts — отображение невидимых символов (NBSP/SHY → ␣/¬)
│   ├── welcome-modal.ts — приветственная модалка первого запуска
│   ├── yo-report-modal.ts — отчёт «что изменит ёфикатор»
│   ├── whats-new-modal.ts — окно «Что нового» после обновления версии
│   ├── yo-builtin.ts — разбор и ленивое кэширование встроенного словаря ёфикатора
│   ├── yo-words.ts — пользовательский словарь ёфикатора (добавление слов)
│   └── yo-download.ts — загрузка словаря из сети по кнопке в настройках
├── tests — unit, интеграционные, property-based и snapshot-тесты
│   ├── bench — бенчмарки
│   │   └── pipeline.bench.ts — замеры полного пайплайна, protect и applyPipeline (1 КБ–1 МБ)
│   ├── core — тесты ядра
│   │   ├── processor.test.ts — processTypographText: режимы и статистика
│   │   ├── settings.test.ts — getEffectiveSettingsForMode и PIPELINE_TOGGLE_KEYS
│   │   └── utils.test.ts — escapeRegex и patternWithFlexibleSpaces
│   ├── coverage-branches.test.ts — редкие ветви для порога покрытия branches
│   ├── coverage_gaps.test.ts — добор покрытия: protect, typography, i18n, transforms, vendor
│   ├── dictionaries.test.ts — загрузка yo.json и обработка ошибок
│   ├── editor.test.ts — замена содержимого с сохранением undo
│   ├── format.test.ts — toUnicode/fromUnicode (NBSP/SHY ↔ HTML)
│   ├── _helpers.ts — общие фикстуры и fast-check генераторы
│   ├── hyphenator.test.ts — createHypher на русских паттернах
│   ├── i18n.test.ts — 7 локалей: detect/resolve/setLocale, nativeName, t, полнота
│   ├── integration — интеграционные сценарии
│   │   ├── apply_typography.test.ts — applyTypography/removeAllTypography с моками UI
│   │   └── headings.test.ts — заголовки во всех режимах применения
│   ├── integration.test.ts — связка protect + pipeline + format
│   ├── live-invisible.test.ts — поиск невидимых символов для подсветки (8 видов)
│   ├── hints.test.ts — findChangedSpan: диапазон различий для неразрушающих подсказок
│   ├── minus-nbhyphen.test.ts — знак минус и неразрывный дефис
│   ├── live-mode.test.ts — обработка одной строки в live-режиме
│   ├── live-protect.test.ts — computeProtectedLines: fence, math, frontmatter
│   ├── _mocks — моки внешних API
│   │   └── obsidian.ts — минимальный мок Obsidian (Notice, Modal и др.)
│   ├── pipeline — сквозные тесты пайплайна
│   │   └── protect_format_live.test.ts — совместная работа protect/format/live-protect
│   ├── pipeline.test.ts — порядок правил и статистика applyPipeline
│   ├── profiles.test.ts — профили заметок из frontmatter
│   ├── property-pipeline.test.ts — property-based тесты пайплайна (fast-check)
│   ├── property-protect.test.ts — property-based roundtrip protect/restore
│   ├── property-transforms.test.ts — property-based инварианты трансформаций
│   ├── protect-extra.test.ts — защитные ветви protect (вложенные плейсхолдеры)
│   ├── protect.test.ts — protect/restore для Markdown, HTML, Obsidian и math
│   ├── real-hypher.test.ts — реальные русские переносы через Hypher
│   ├── real-notes — реалистичные заметки-фикстуры
│   │   ├── 01-scientific.md — научный текст
│   │   ├── 02-technical-docs.md — техническая документация
│   │   ├── 03-readme.md — README
│   │   ├── 04-notes-callouts.md — заметки и callout-блоки
│   │   ├── 05-poem-dialogues.md — стихи и диалоги
│   │   ├── 06-nested-quotes.md — вложенные кавычки
│   │   ├── 07-letter.md — письмо
│   │   ├── 08-tasks.md — чек-листы задач
│   │   ├── 09-tables.md — таблицы
│   │   ├── 10-mixed.md — смешанный контент
│   │   ├── 11-emoji.md — эмодзи
│   │   ├── 12-dialogue.md — диалоги
│   │   ├── 13-addresses.md — адреса
│   │   ├── 14-numbers.md — числа, даты, валюты
│   │   └── 15-links.md — ссылки
│   ├── real-notes.test.ts — snapshot-тесты на реальных заметках
│   ├── settings-file.test.ts — сериализация настроек и дефолтов
│   ├── settings-transfer.test.ts — импорт/экспорт настроек
│   ├── vl-tools.test.ts — провайдер кнопок vl-tools: группы, обработчики, публикация
│   ├── structural.test.ts — структурные правила и их интеграция с процессором
│   ├── __snapshots__ — эталонные снапшоты
│   │   ├── real-notes.test.ts.snap — снапшоты real-notes
│   │   └── snapshots.test.ts.snap — снапшоты типовых примеров
│   ├── snapshots.test.ts — snapshot-тесты пайплайна на типовых примерах
│   ├── tests-readme.md — шпаргалка по тестам, fuzz и бенчмаркам
│   ├── transforms — тесты отдельных правил
│   │   ├── custom.test.ts — пользовательские замены, разделители и ошибки regex
│   │   ├── dashes.test.ts — диалоговые тире и расширенные дефисы
│   │   ├── extended-nbsp.test.ts — инициалы, §, сокращения, единицы и компании
│   │   ├── fractions.test.ts — дроби Unicode
│   │   ├── headings.test.ts — isHeadingLine/headingLineFlags и удаление SHY
│   │   ├── hyphens.test.ts — addSoftHyphens, дефисные слова, идемпотентность
│   │   ├── joins_dashes_quotes.test.ts — совместные тесты joins/dashes/quotes
│   │   ├── joins.test.ts — NBSP-склейки
│   │   ├── numbers_spaces_misc.test.ts — числа, пробелы, NBSP, ё и переносы
│   │   ├── numbers.test.ts — числа, валюты, порядковые и ISO-даты
│   │   ├── quotes.test.ts — вложенные кавычки и полный пайплайн
│   │   ├── spaces.test.ts — cleanupSpaces с сохранением Markdown-отступов
│   │   ├── symbols.test.ts — символы, дроби, римские, BOM и повторы
│   │   └── yo.test.ts — ёфикатор: регистр, невидимые символы, NBSP
│   ├── typography.test.ts — applyTypography/removeAllTypography, превью и undo
│   ├── utils-helpers.test.ts — errorMessage и валидация настроек
│   ├── wave1-extra.test.ts — остаточные тесты Wave 1
│   ├── wave1.test.ts — правила Wave 1 (дроби и др.)
│   ├── wave2.test.ts — правила Wave 2 (римские цифры и др.)
│   ├── welcome-modal.test.ts — welcome-модалка и флаг welcomeShown
│   ├── yo-builtin.test.ts — встроенный компактный словарь совпадает с data/yo.json
│   ├── yo-context.test.ts — контекстные фразы ёфикатора
│   ├── yo-report.test.ts — сбор пар для отчёта ёфикатора
│   ├── yo-words.test.ts — добавление слов в свои ё-слова
│   └── yo-download.test.ts — загрузка словаря из сети: успех, ошибки, валидация
├── tsconfig.json — конфигурация TypeScript
├── versions.json — совместимость версий плагина с версиями Obsidian
└── vitest.config.ts — конфигурация Vitest: include, coverage, alias obsidian

28 directories, 229 files
```

## Служебные файлы (не показаны в дереве)

- `.github/workflows/ci.yml` — CI: проверка типов, тесты, покрытие.
- `.github/workflows/fuzz.yml` — fuzz-прогоны protect.
- `.github/workflows/release.yml` — сборка и публикация релиза.
- `.github/workflows/howto.md` — заметки по работе с workflows.
- `.gitignore` — исключения git (node_modules, кеши, артефакты).
- `.nvmrc` — версия Node для nvm.
- `.oxlintrc.json` — конфигурация oxlint.
- `eslint.config.mjs` — конфигурация ESLint (официальный линтер ревью Obsidian, `eslint-plugin-obsidianmd`).
