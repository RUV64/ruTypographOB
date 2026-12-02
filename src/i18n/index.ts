/**
 * Локализация плагина.
 *
 * Архитектура:
 *   • строки вынесены в locales/{ru,en,be,uk,de,zh-CN,fr}.json (плоские ключи через точку);
 *   • JSON импортируются и компилируются прямо в main.js: во время работы
 *     плагин не читает файлы локалей с диска (важно для каталога Obsidian,
 *     куда попадают только main.js, manifest.json и styles.css);
 *   • t() — единая точка доступа: t('notices.applied', { count: 5 }).
 *
 * Почему JSON, а не .ts:
 *   • переводчику не нужен TypeScript;
 *   • diff в git читаемее (только строки, а не объект с функциями).
 *
 * Что НЕ локализуется:
 *   • manifest.json.description — поле Community Plugins, обычно на английском;
 *   • имена команд в Ctrl+P после смены языка — Obsidian не поддерживает
 *     переименование addCommand без перезагрузки плагина.
 */
import ruBundled from '../../locales/ru.json';
import enBundled from '../../locales/en.json';
import beBundled from '../../locales/be.json';
import ukBundled from '../../locales/uk.json';
import deBundled from '../../locales/de.json';
import zhCNBundled from '../../locales/zh-CN.json';
import frBundled from '../../locales/fr.json';

/**
 * Поддерживаемые локали.
 * Чтобы добавить новую — расширить union, добавить импорт JSON
 * и добавить в LOCALES + bundled + detectLocale + nativeName.
 *
 * `zh-CN` — упрощённый китайский. Obsidian хранит для него код `zh`,
 * традиционный (`zh-TW`) не подхватывается автоматически.
 */
export type Locale = 'ru' | 'en' | 'be' | 'uk' | 'de' | 'zh-CN' | 'fr';

/**
 * Настройка «Язык интерфейса». `auto` — по системе.
 * Хранится в data.json как строка.
 */
export type LanguageSetting = 'auto' | Locale;

/**
 * Тип ключа локализации. Выводится из ru.json: если добавили новый ключ
 * в ru.json — он автоматически доступен в t() с проверкой на этапе
 * компиляции.
 *
 * Использование: t('notices.applied') — TS проверит, что ключ существует.
 * Если передать произвольную строку — TS не пожалуется (в t() есть
 * `MessageKey | string`), но в IDE не будет автодополнения.
 */
export type MessageKey = keyof typeof ruBundled;

/** Плоский словарь: ключ (с точками) → строка (с плейсхолдерами {name}). */
type Dictionary = Record<string, string>;

/** Только собственные ключи: не путать `t('toString')` с методом Object.prototype. */
function hasOwn(object: object, key: PropertyKey): boolean {
	return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * Бандл-версии — всегда в main.js (импортированы из JSON).
 * Используются как fallback, если файл в <plugin>/locales/ отсутствует
 * или повреждён.
 */
const bundled: Record<Locale, Dictionary> = {
	ru: ruBundled,
	en: enBundled,
	be: beBundled,
	uk: ukBundled,
	de: deBundled,
	'zh-CN': zhCNBundled,
	fr: frBundled
};

/**
 * Рабочие словари. Это независимая копия бандл-версий: строки уже
 * скомпилированы в main.js и приходят из импортов locales/*.json.
 */
const messages: Record<Locale, Dictionary> = { ...bundled };

/**
 * Текущая локаль. По умолчанию 'en' — safe default, если setLocale()
 * не вызвали. После onload() перезаписывается на resolved язык.
 */
let currentLocale: Locale = 'en';

/**
 * Код языка Obsidian → наша локаль.
 * Obsidian использует `zh` для упрощённого китайского и `zh-TW` для
 * традиционного; второй в список не входит — он уйдёт на fallback 'en'.
 */
const STORED_LOCALE_MAP: Record<string, Locale> = {
	ru: 'ru',
	en: 'en',
	be: 'be',
	uk: 'uk',
	de: 'de',
	fr: 'fr',
	zh: 'zh-CN',
	'zh-cn': 'zh-CN',
	'zh-hans': 'zh-CN'
};

/** Префиксы navigator.language, которые однозначно определяют локаль. */
const NAV_LOCALE_PREFIXES: ReadonlyArray<readonly [string, Locale]> = [
	['be', 'be'],
	['ru', 'ru'],
	['uk', 'uk'],
	['de', 'de'],
	['fr', 'fr'],
	['en', 'en']
];

/** Традиционный китайский: не должен автоматически включать zh-CN. */
const TRADITIONAL_ZH_PREFIXES: readonly string[] = ['zh-tw', 'zh-hant', 'zh-hk', 'zh-mo'];

/**
 * Определяет текущий язык системы.
 *
 * Приоритет:
 *   1. localStorage.getItem('language') — Obsidian хранит выбранный
 *      язык интерфейса именно там (значения 'ru', 'uk', 'de', 'zh', ...).
 *   2. navigator.language — язык браузера/ОС (например, 'uk-UA').
 *   3. Fallback — 'en'.
 *
 * Язык из localStorage проверяется по точному коду: 'zh-TW' не должен
 * превращаться в упрощённый китайский. В navigator.language допускаются
 * региональные суффиксы ('fr-CA', 'zh-Hans-CN') и подчёркивание вместо
 * дефиса ('zh_CN').
 *
 * try/catch — navigator/localStorage могут быть недоступны в некоторых
 * sandbox-сценариях (тесты, SSR). Безопасно возвращаем 'en'.
 */
export function detectLocale(): Locale {
	// 1. Obsidian language (localStorage может быть заблокирован в sandbox).
	try {
		const stored = (typeof localStorage === 'undefined' ? undefined : localStorage)
			?.getItem('language')
			?.toLowerCase()
			.replace(/_/g, '-');
		if (stored && hasOwn(STORED_LOCALE_MAP, stored)) {
			return STORED_LOCALE_MAP[stored];
		}
	} catch { /* localStorage throws — идём к navigator */ }

	// 2. Browser/OS language (navigator может отсутствовать в Node).
	try {
		const nav = ((typeof navigator === 'undefined' ? '' : navigator.language) || 'en')
			.toLowerCase()
			.replace(/_/g, '-');
		if (nav.startsWith('zh')) {
			if (!TRADITIONAL_ZH_PREFIXES.some(prefix => nav.startsWith(prefix))) {
				return 'zh-CN';
			}
		} else {
			for (const [prefix, locale] of NAV_LOCALE_PREFIXES) {
				if (nav.startsWith(prefix)) return locale;
			}
		}
	} catch { /* ignore */ }

	return 'en';
}

/**
 * Преобразует настройку в конкретную локаль.
 * 'auto' → detectLocale(), иначе — как есть.
 */
export function resolveLocale(setting: LanguageSetting): Locale {
	return setting === 'auto' ? detectLocale() : setting;
}

/**
 * Устанавливает текущую локаль.
 * Защита: если locale нет в messages (теоретически невозможно, но
 * при повреждении данных) — откатываемся на 'en'.
 */
export function setLocale(locale: Locale): void {
	currentLocale = hasOwn(messages, locale) ? locale : 'en';
}

/** Возвращает текущую локаль (для отладки/тестов). */
export function getLocale(): Locale {
	return currentLocale;
}

/**
 * Нативное название языка — для выпадающего списка в настройках.
 * «Русский», а не «Russian», чтобы пользователь узнавал свой язык
 * даже если случайно переключился на непонятный.
 */
export function nativeName(locale: Locale): string {
	return {
		ru: 'Русский',
		en: 'English',
		be: 'Беларуская',
		uk: 'Українська',
		de: 'Deutsch',
		'zh-CN': '简体中文',
		fr: 'Français'
	}[locale];
}

/**
 * Возвращает строку для ключа на текущем языке.
 *
 * Приоритет поиска:
 *   1. messages[currentLocale][key] — текущая локаль;
 *   2. messages.en[key] — английский fallback;
 *   3. key — сам ключ (для отладки: если в UI видно «settings.groups.symbols»,
 *      значит ключ отсутствует в словарях).
 *
 * Интерполяция: t('notices.applied', { count: 5 }) →
 *   "применено замен — 5."
 * Плейсхолдеры в JSON: "применено замен — {count}."
 *
 * Замена \u00A0 → ␣ НЕ делается — это UI-специфика превью-модалки,
 * которая сама вызывает escapeVisible.
 */
export function t(key: MessageKey | string, params?: Record<string, string | number>): string {
	const dict = messages[currentLocale] ?? messages.en;
	// hasOwn важен для ключей вроде 'constructor': они не должны
	// случайно вернуть метод Object.prototype вместо строки/фолбэка.
	const template = hasOwn(dict, key)
		? dict[key]
		: hasOwn(messages.en, key)
			? messages.en[key]
			: key;
	if (!params) return template;
	return template.replace(/\{(\w+)\}/g, (_: string, k: string) => {
		const v = params[k];
		return v !== undefined ? String(v) : `{${k}}`;  // оставляем {k} видимым — отладка
	});
}
