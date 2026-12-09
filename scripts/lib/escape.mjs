/**
 * Экранирование не-ASCII в `\uXXXX` для зеркал фикстур.
 * Отдельный модуль без побочных эффектов — импортируется и скриптом, и тестом.
 */
export function escapeNonAscii(text) {
	return text.replace(/[\u0080-\uFFFF]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}
