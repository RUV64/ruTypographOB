/**
 * Цифровое тире U+2012 — релиз 3.0.
 *
 * Заменяет дефис-минус между цифрами на цифровое тире (равно по ширине цифре):
 * телефоны и каталожные коды, где важно выравнивание — «123-45-67» → «123‒45‒67».
 * Правило **выключено по умолчанию**: может задеть числовые диапазоны
 * («2020-2026»); для диапазонов используйте тире (em/en).
 *
 * Lookahead (не lookbehind).
 */
import { FIGURE_DASH } from '../constants';
import type { Transform } from '../types';

export const convertFigureDash: Transform = (text) => {
	let count = 0;
	text = text.replace(/(\d)-(?=\d)/g, (_match, prev: string) => {
		count++;
		return `${prev}${FIGURE_DASH}`;
	});
	return { text, count };
};
