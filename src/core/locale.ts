/**
 * Локаль типографики ядра (по мотивам polytypo).
 *
 * В отличие от UI-локали (`src/i18n`), здесь нет тихого фолбэка: локаль
 * передаётся вызывающим кодом явно, а неизвестная — ошибка. Так интеграции
 * не получают неожиданно «английское» поведение вместо запрошенного.
 *
 * Сейчас ядро реализует русскую типографику, поэтому поддерживается одна
 * локаль — `ru`. Список расширяется вместе с реализацией.
 */

/** Поддерживаемые локали типографики. */
export const SUPPORTED_LOCALES = ['ru'] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

/** Локаль по умолчанию, если вызывающий код не передал её явно. */
export const DEFAULT_LOCALE: SupportedLocale = 'ru';

/**
 * Приводит строку к поддерживаемой локали.
 * Неизвестная локаль — ошибка (без тихого фолбэка на локаль по умолчанию).
 */
export function resolveLocale(locale: string): SupportedLocale {
	if ((SUPPORTED_LOCALES as readonly string[]).includes(locale)) {
		return locale as SupportedLocale;
	}
	throw new Error(
		`Unsupported typography locale: "${locale}". Supported: ${SUPPORTED_LOCALES.join(', ')}`
	);
}
