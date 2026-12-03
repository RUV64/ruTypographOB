/**
 * Проверки значений из UI перед записью в настройки.
 *
 * Значения приходят из `addDropdown`/`addOption`, но источник может
 * измениться (или данные окажутся повреждены) — валидируем явно,
 * без небезопасных приведений `as`.
 */
import type { LanguageSetting } from '../i18n';
import type { TypographyMode } from '../core/settings';

const LANGUAGES: ReadonlySet<string> = new Set<LanguageSetting>([
	'auto', 'ru', 'en', 'be', 'uk', 'de', 'zh-CN', 'fr'
]);

const TYPOGRAPHY_MODES: ReadonlySet<string> = new Set<TypographyMode>([
	'full', 'typography-only', 'hyphens-only'
]);

export function isLanguageSetting(value: unknown): value is LanguageSetting {
	return typeof value === 'string' && LANGUAGES.has(value);
}

export function isTypographyMode(value: unknown): value is TypographyMode {
	return typeof value === 'string' && TYPOGRAPHY_MODES.has(value);
}
