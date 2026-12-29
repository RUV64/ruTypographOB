/**
 * Краткие заметки о выпусках для окна «Что нового» (RFC 0001).
 *
 * Зачем отдельно от locales/*.json: это данные о релизах, а не строки UI.
 * Тексты есть в ru и en; для be/uk используется русский, для остальных —
 * английский. Локализованные заголовок/кнопки окна лежат в locales/*.json.
 *
 * Важно: при выпуске новой версии добавьте сюда запись с её номером —
 * это проверяет tests/changelog.test.ts (для текущей версии из manifest.json).
 */
import type { Locale } from './i18n';

/** Где посмотреть полный список изменений. */
export const CHANGELOG_URL = 'https://github.com/RUV64/ruTypographOB/releases';

const NOTES_RU: Record<string, string[]> = {
	'3.6.1': [
		'Вкладка настроек снова открывается на мобильных Obsidian старше 1.13 — настройки рендерятся тем же списком, что и на новых версиях',
		'Превью изменений: diff виден сразу, статистика и правила свёрнуты; на телефоне «Было/Стало» идут друг под другом, кнопки закреплены внизу',
		'Повторное применение типографики больше не меняет текст: «: :» сразу становится «:», а не «::»',
		'Длинные списки (диагностика, ё-слова) прокручиваются, не выталкивая кнопки за экран'
	],
	'3.6.0': [
		'Интеграция с vl-tools: кнопки типографики в панели — с группами и иконками',
		'Подсветка невидимых символов: серые глифы ␣ ¬ ° ⁃ ‿ ⛚ ¶ ↵ для NBSP, переносов, дефисов, соединителей, разрывов строк и подозрительных символов',
		'Сервисные команды убраны из палитры: настройки, ё-слова, «что нового»'
	],
	'3.5.1': [
		'Внутренний выпуск: тестовое покрытие выросло до 99% строк и 96% функций',
		'Добавлены тесты модалок и CM6-расширений live-режима',
		'Поведение плагина не менялось'
	],
	'3.5.0': [
		'Новое правило «Опечатки раскладки»: «ghbdtn» → «привет» (по умолчанию выключено)',
		'Знак умножения: «10 x 5» → «10×5»',
		'Пробел перед процентами убирается: «50 %» → «50%»'
	],
	'3.4.3': [
		'Обработка вставки больше не мешает другим плагинам: Paste Table, NamedLinks, Auto Link Title',
		'Новая опция «Уступать другим плагинам вставки» — включена по умолчанию'
	],
	'3.4.2': [
		'Live-режим больше не применяет структурные правила: концевой пробел сохраняется, лишняя пустая строка не появляется'
	],
	'3.4.1': [
		'Устранено предупреждение ревью каталога: доступ к Node-модулям через window.require'
	],
	'3.4.0': [
		'Опции правил: форма NBSP, форматы дат/телефонов, исключения переносов',
		'Гранулярный выбор замен стрелок и математики',
		'Профили по тегам и модалка управления профилями',
		'Новые структурные правила списков и чистка вставляемого текста'
	],
	'3.3.0': [
		'Неразрушающие подсказки типографики прямо в редакторе — без правки текста',
		'Инструмент ревью снапшотов и ежедневный fuzz',
		'Кэш защищённых строк: live-режим быстрее на больших файлах',
		'Сборка на pnpm и чистка мёртвого кода'
	],
	'3.2.0': [
		'Conformance-фикстуры (in/out) с проверкой идемпотентности и зеркалом \\uXXXX',
		'protect диапазонами (код-поинты) для шаблонов ${…} и ICU',
		'Режимы html/yaml: обработка только текста, разметка не трогается',
		'Публичные стабильные rule_id и явная локаль ядра'
	],
	'3.0.0': [
		'Структурные правила: пробелы и строки, склейки, заголовки/списки/сноски',
		'Опции правил: разряды, десятичный знак, стиль тире и кавычек',
		'Профили заметок и папок через frontmatter и JSON',
		'Ёфикатор 2.0: свои ё-слова, контекстные фразы, отчёты',
		'Подсветка невидимых символов прямо в редакторе',
		'Headless-ядро @rutypograph/core и CLI',
		'Совместимость с iOS < 16.4 — без lookbehind'
	],
	'2.5.2': [
		'Исправлены замечания автопроверки каталога: доступ к Node-модулям только на десктопе',
		'Чистка типов (лишние утверждения, схлопнутые union)'
	],
	'2.5.1': [
		'Совместимость с iOS < 16.4: плагин снова загружается на старых движках (убраны lookbehind)',
		'Исправлены замечания ревью каталога Obsidian'
	],
	'2.5.0': [
		'Реестр правил — единый источник истины для состава и настроек',
		'Пользовательские замены стали понятнее: три раздела вместо одного поля',
		'Подробная справка по каждому параметру — значок «?» рядом с настройкой',
		'Новое превью: построчный и пословный diff, навигация, тумблеры правил',
		'Пакетная обработка папки: предпросмотр, резервные копии, откат',
		'Группы настроек снова сворачиваются'
	]
};

const NOTES_EN: Record<string, string[]> = {
	'3.6.1': [
		'The settings tab opens again on mobile Obsidian older than 1.13 — settings render from the same list as on newer versions',
		'Change preview: the diff is visible right away while stats and rules are collapsed; on phones “Before/After” stack and the buttons stay pinned at the bottom',
		'Applying typography twice no longer changes the text: “: :” becomes “:” right away instead of “::”',
		'Long lists (diagnostics, ё-words) scroll instead of pushing the buttons off screen'
	],
	'3.6.0': [
		'vl-tools integration: typography buttons in the panel, with groups and icons',
		'Invisible-character highlighting: gray glyphs ␣ ¬ ° ⁃ ‿ ⛚ ¶ ↵ for NBSP, hyphens, joiners, line breaks and suspicious characters',
		'Service commands removed from the palette: settings, ё-words, “what’s new”'
	],
	'3.5.1': [
		'Internal release: test coverage is up to 99% lines and 96% functions',
		'Added tests for modals and live-mode CM6 extensions',
		'No behavior changes'
	],
	'3.5.0': [
		'New “Keyboard layout typos” rule: “ghbdtn” → “привет” (off by default)',
		'Multiplication sign: “10 x 5” → “10×5”',
		'Space before percent signs is removed: “50 %” → “50%”'
	],
	'3.4.3': [
		'Paste handling no longer interferes with other plugins: Paste Table, NamedLinks, Auto Link Title',
		'New “Yield to other paste plugins” option, on by default'
	],
	'3.4.2': [
		'Live mode no longer runs structural rules: the trailing space is kept and no extra blank line appears'
	],
	'3.4.1': [
		'Fixed a directory review warning: Node module access via window.require'
	],
	'3.4.0': [
		'Rule options: NBSP form, date/phone formats, hyphenation exceptions',
		'Granular selection of arrow and math replacements',
		'Tag profiles and a named-profiles manager',
		'New list structural rules and pasted-text cleanup'
	],
	'3.3.0': [
		'Non-destructive typography hints right in the editor — without editing',
		'Snapshot review tool and daily fuzz',
		'Protected-lines cache: live mode is faster on large files',
		'pnpm build and dead-code cleanup'
	],
	'3.2.0': [
		'Conformance fixtures (in/out) with idempotency checks and a \\uXXXX mirror',
		'protect by ranges (code points) for ${…} and ICU templates',
		'html/yaml modes: only prose is touched, markup is preserved',
		'Public stable rule_id and an explicit core locale'
	],
	'3.0.0': [
		'Structural rules: whitespace and lines, joins, headings/lists/footnotes',
		'Per-rule options: digit grouping, decimal mark, dash and quote style',
		'Note and folder profiles via frontmatter and JSON',
		'Yoficator 2.0: custom ё-words, contextual phrases, reports',
		'Invisible-character highlighting right in the editor',
		'Headless core @rutypograph/core and CLI',
		'iOS < 16.4 compatibility — no lookbehind'
	],
	'2.5.2': [
		'Fixed catalog review findings: Node modules are accessed on desktop only',
		'Type cleanup (redundant assertions, collapsed unions)'
	],
	'2.5.1': [
		'Compatibility with iOS < 16.4: the plugin loads again on older engines (lookbehind removed)',
		'Fixed Obsidian catalog review findings'
	],
	'2.5.0': [
		'Rule registry — a single source of truth for rules and settings',
		'Clearer custom replacements: three sections instead of one field',
		'Detailed help for every setting — a “?” icon next to it',
		'New preview: line and word diff, navigation, per-rule toggles',
		'Folder batch processing: preview, backups, rollback',
		'Collapsible settings groups are back'
	]
};

/** Заметки о выпуске: ru для ru/be/uk, иначе — английские. */
export function getVersionHighlights(version: string, locale: Locale): string[] | undefined {
	const ru = locale === 'ru' || locale === 'be' || locale === 'uk';
	if (ru) return NOTES_RU[version] ?? NOTES_EN[version];
	return NOTES_EN[version];
}
