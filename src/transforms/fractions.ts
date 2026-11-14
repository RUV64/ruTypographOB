import type { Transform } from '../types';

/**
 * Типографские дроби из Unicode: 1/2 → ½, 1/3 → ⅓, …, 1/10 → ⅒.
 *
 * Правила:
 *   • только «отдельные» дроби: слева и справа не цифра и не слэш.
 *     «21/2», «1/23», «11/10», «1/2/2024» — не трогаем (части чисел/дат).
 *   • 1/10 обрабатывается раньше 1/2 — сортировка по длине (убывание).
 *   • Даты (01/02/2024, 12/25) не трогаются — там lookaround.
 *
 * Настройка: `enableFractions` (по умолчанию — on).
 */
const FRACTIONS: Record<string, string> = {
	'1/10': '⅒',
	'1/2':  '½',
	'1/3':  '⅓',
	'2/3':  '⅔',
	'1/4':  '¼',
	'3/4':  '¾',
	'1/5':  '⅕',
	'2/5':  '⅖',
	'3/5':  '⅗',
	'4/5':  '⅘',
	'1/6':  '⅙',
	'5/6':  '⅚',
	'1/7':  '⅐',
	'1/8':  '⅛',
	'3/8':  '⅜',
	'7/8':  '⅞',
	'1/9':  '⅑'
};

// Сортируем по длине ключа (убывание): «1/10» должен идти раньше «1/2».
const PATTERN = Object.keys(FRACTIONS)
	.sort((a, b) => b.length - a.length)
	.map(s => s.replace('/', '\\/'))
	.join('|');

// (?<![\d/]) и (?![\d/]) — не часть числа, даты или другой дроби.
const RE = new RegExp(`(?<![\\d/])(${PATTERN})(?![\\d/])`, 'g');

export const convertFractions: Transform = (text) => {
	let count = 0;
	const result = text.replace(RE, (m) => {
		const rep = FRACTIONS[m];
		if (!rep) return m;
		count++;
		return rep;
	});
	return { text: result, count };
};

/** Для тестов. */
export const _fractionsMap = FRACTIONS;
