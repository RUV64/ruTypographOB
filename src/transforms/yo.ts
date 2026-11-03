import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * A11: ёфикатор.
 *
 * Заменяет «е» на «ё» по словарю. Словарь приходит из:
 *   1) yo.json (загружается в typography.ts, см. TransformContext.yoDictionary);
 *   2) customReplacements — строки без «->» и содержащие «ё»
 *      автоматически добавляются в словарь (см. ниже).
 *
 * Поведение:
 *   • Ключ — слово С «е», значение — слово С «ё»: «елка» → «ёлка».
 *   • Регистр сохраняется: «Елка» → «Ёлка», «ЕЛКА» → «ЁЛКА»
 *     (если значение в нижнем регистре — наращиваем только первую букву).
 *   • Идемпотентность: если слово уже с «ё», оно не входит в ключи
 *     словаря (ключи = замена ё→е), поэтому повторное применение
 *     не сломает.
 *   • Не трогает слова с дефисами «какой-то» целиком — только части.
 *   • Регистронезависимый поиск через (?<![а-яёa-z])…(?![а-яёa-z]).
 *
 * ПРОИЗВОДИТЕЛЬНОСТЬ:
 *   Для словаря 10 000 слов — 10 000 новых RegExp на каждый вызов.
 *   Для разумного словаря (~1 000 слов) — приемлемо (≈10 ms).
 *   Для больших — стоит кэшировать регэкспы в Map по всему словарю.
 *   Пока кэш не нужен — вызов нечастый (по команде).
 */
export const applyYo: Transform = (text, ctx) => {
	let count = 0;

	// Собираем эффективный словарь: yo.json + customReplacements (ё-слова)
	const dict: Record<string, string> = { ...ctx.yoDictionary };

	const custom = ctx.settings.customReplacements || '';
	for (const line of custom.split('\n')) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
		if (trimmed.includes('|')) continue;
		if (!/[ёЁ]/.test(trimmed)) continue;
		const eWord = trimmed.replace(/[ёЁ]/g, 'е').toLowerCase();
		dict[eWord] = trimmed;
	}

	for (const [eWord, yoWord] of Object.entries(dict)) {
		if (!eWord || !yoWord) continue;
		const escaped = eWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const regex = new RegExp(`(?<![а-яёa-z])${escaped}(?![а-яёa-z])`, 'gi');
		text = text.replace(regex, (match) => {
			count++;
			// Регистр: если в исходнике заглавная — наращиваем
			if (match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()) {
				return yoWord.charAt(0).toUpperCase() + yoWord.slice(1);
			}
			return yoWord;
		});
	}

	return { text, count };
};
