/**
 * Неразрушающие подсказки типографики (релиз 3.3, §5).
 *
 * Чистая функция без зависимостей от CodeMirror/Obsidian — тестируется отдельно.
 * По исходной строке и её типографскому варианту возвращает диапазон (в
 * координатах ИСХОДНОЙ строки), который изменился бы. CM6-расширение
 * подсвечивает этот диапазон, не меняя текст.
 */

export interface ChangedSpan {
	from: number;
	to: number;
}

/**
 * Диапазон различий (общий префикс / общий суффикс оставляем как совпадающие).
 * Возвращает null, если строки равны или исходная строка пуста.
 */
export function findChangedSpan(original: string, transformed: string): ChangedSpan | null {
	if (original === transformed || original.length === 0) return null;

	const max = Math.min(original.length, transformed.length);
	let prefix = 0;
	while (prefix < max && original[prefix] === transformed[prefix]) prefix++;

	let suffix = 0;
	while (
		suffix < max - prefix &&
		original[original.length - 1 - suffix] === transformed[transformed.length - 1 - suffix]
	) {
		suffix++;
	}

	const from = Math.min(prefix, original.length - 1);
	const to = Math.min(original.length, Math.max(from + 1, original.length - suffix));
	return { from, to };
}
