/**
 * Ёфикатор: замена «е» на «ё» по словарю.
 *
 * Словарь приходит из:
 *   1) yo.json — загружается в typography.ts, лежит в ctx.yoDictionary;
 *   2) customReplacements — строки без «|» и содержащие «ё»
 *      автоматически добавляются (например, «ёлка» в customReplacements).
 *
 * Поведение:
 *   • Ключ — слово с «е», значение — слово с «ё»: «елка» → «ёлка».
 *   • Регистр сохраняется: «Елка» → «Ёлка», «ЕЛКА» → «ЁЛКА» (если
 *     значение в нижнем регистре — наращиваем только первую букву).
 *   • Идемпотентность: ключи = замена ё→е, поэтому слово, уже
 *     содержащее «ё», не входит в ключи и не будет тронуто.
 *
 * Производительность:
 *   Для словаря 10 000 слов — 10 000 новых RegExp на каждый вызов.
 *   Для ~1 000 слов — приемлемо (≈10 ms). Для больших — стоит кэшировать.
 */
import { NBSP } from '../constants';
import type { Transform } from '../types';
import { escapeRegex } from '../utils/regex';

export const applyYo: Transform = (text, ctx) => {
	let count = 0;

	// ─── Собираем эффективный словарь ────────────────────────────
	// yo.json + customReplacements (строки с «ё» без |).
	const dict: Record<string, string> = { ...ctx.yoDictionary };

	const custom = ctx.settings.customReplacements || '';
	for (const line of custom.split('\n')) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
		if (trimmed.includes('|')) continue;   // это правило замены, не ё-слово
		if (!/[ёЁ]/.test(trimmed)) continue;   // нет «ё» — не ё-слово
		const eWord = trimmed.replace(/[ёЁ]/g, 'е').toLowerCase();
		dict[eWord] = trimmed;
	}

	// ─── Проходим по словарю ─────────────────────────────────────
	for (const [eWord, yoWord] of Object.entries(dict)) {
		if (!eWord || !yoWord) continue;

		const escaped = escapeRegex(eWord);
		const regex = new RegExp(`(?<![а-яёa-z])${escaped}(?![а-яёa-z])`, 'gi');

		text = text.replace(regex, (match) => {
			count++;
			// Регистр: если в исходнике заглавная — наращиваем.
			// match[0] !== match[0].toLowerCase() — защита от случая, когда
			// match[0] — цифра/символ (toUpperCase === toLowerCase).
			if (match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()) {
				return yoWord.charAt(0).toUpperCase() + yoWord.slice(1);
			}
			return yoWord;
		});
	}

	return { text, count };
};
