/** Экранирует строку для безопасной вставки в RegExp. */
export function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Превращает экранированный шаблон с пробелами в шаблон,
 * допускающий произвольные пробельные последовательности.
 */
export function patternWithFlexibleSpaces(escaped: string): string {
	return /\s/.test(escaped) ? escaped.replace(/\s+/g, '\\s+') : escaped;
}
