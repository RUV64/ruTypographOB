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
	'3.2.0': [
		'Conformance-фикстуры (in/out) с проверкой идемпотентности и зеркалом \\uXXXX',
		'protect диапазонами (код-поинты) для шаблонов ${…} и ICU',
		'Режимы html/yaml: обработка только текста, разметка не трогается',
		'Публичные стабильные rule_id и явная локаль ядра'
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
	'3.2.0': [
		'Conformance fixtures (in/out) with idempotency checks and a \\uXXXX mirror',
		'protect by ranges (code points) for ${…} and ICU templates',
		'html/yaml modes: only prose is touched, markup is preserved',
		'Public stable rule_id and an explicit core locale'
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
