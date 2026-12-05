/**
 * Знак минус (U+2212) — релиз 3.0.
 *
 * Дефис-минус (`-`) заменяется на типографский минус `−` в числовых/математических
 * контекстах. Правило **выключено по умолчанию** (рискованное). Режим — опция:
 *   • negative    — отрицательные числа: «-5», «(-5)», «= -5» (по умолчанию);
 *   • subtraction — вычитание с пробелами: «10 - 3» → «10 − 3»;
 *   • both        — оба.
 *
 * Защита: маркеры списка («- 5»), дефисные слова («из-5») и уже готовый «−» не трогаются.
 * Без lookbehind (важно для iOS < 16.4).
 */
import { MINUS } from '../constants';
import type { Transform } from '../types';

export const convertMinus: Transform = (text, ctx) => {
	const mode = ctx.settings.minusMode;
	let count = 0;

	if (mode === 'negative' || mode === 'both') {
		// Отрицательное число: `-` сразу перед цифрой, слева — граница/оператор.
		// После `-` обязателен пробел быть не может (иначе это маркер списка «- 5»).
		text = text.replace(/(^|[\s(=+×÷*/])-(?=\d)/g, (_match, pre: string) => {
			count++;
			return `${pre}${MINUS}`;
		});
	}

	if (mode === 'subtraction' || mode === 'both') {
		// Вычитание: цифра, пробелы, дефис, пробелы, цифра. Opt-in — может задеть диапазоны.
		text = text.replace(/(\d)\s+-\s+(\d)/g, (_match, a: string, b: string) => {
			count++;
			return `${a} ${MINUS} ${b}`;
		});
	}

	return { text, count };
};
