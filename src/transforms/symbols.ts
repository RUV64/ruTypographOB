/**
 * Замены символов: многоточие, пунктуация, стрелки, math, копирайт,
 * апостроф, двойной «№», римские цифры, повторы, пробелы после знаков.
 *
 * ВАЖНО: convertFractions вынесен в отдельный ./fractions (полный
 * набор из 17 дробей вместо 3).
 */
import type { Transform } from '../types';

/** ... → … (три и более точки). */
export const convertEllipsis: Transform = (text) => {
	let count = 0;
	const result = text.replace(/\.{3,}/g, () => { count++; return '…'; });
	return { text: result, count };
};

/** Схлопывание повторяющейся пунктуации + #103 (?… → ?.., …,) */
export const fixPunctuation: Transform = (text) => {
	let count = 0;
	// Приводим к фиксированной точке: некоторые комбинации («?!?») требуют
	// нескольких проходов, иначе f(f(x)) !== f(x) (ловилось property-тестом).
	let prev: string;
	do {
		prev = text;
		text = text
			.replace(/\?{2,}/g, '?')
			.replace(/!{2,}/g, '!')
			.replace(/,{2,}/g, ',')
			.replace(/;{2,}/g, ';')
			.replace(/:{2,}/g, ':')
			.replace(/!\?/g, '?!')
			.replace(/\?…/g, '?..')
			.replace(/!…/g, '!..')
			.replace(/…,/g, '…');
		if (text !== prev) count++;
	} while (text !== prev);
	return { text, count };
};

/**
 * Активна ли замена: пустой список = включены все; иначе — только перечисленные
 * (через запятую/пробел).
 */
export function enabledInList(list: string, key: string): boolean {
	const items = (list || '').split(/[\s,]+/).filter(Boolean);
	return items.length === 0 || items.includes(key);
}

/** Стрелки. Порядок: длинные раньше коротких. */
export const convertArrows: Transform = (text, ctx) => {
	let count = 0;
	const inc = (r: string): (() => string) => () => { count++; return r; };
	const set = ctx.settings.arrowsEnabled;
	let result = text;
	if (enabledInList(set, '<=>')) result = result.replace(/<=>/g, inc('⇔'));
	if (enabledInList(set, '<->')) result = result.replace(/<->/g, inc('↔'));
	if (enabledInList(set, '-->')) result = result.replace(/-->/g, inc('⟶'));
	if (enabledInList(set, '=>')) result = result.replace(/=>/g, inc('⇒'));
	if (enabledInList(set, '->')) result = result.replace(/->/g, inc('→'));
	if (enabledInList(set, '<-')) result = result.replace(/<-/g, inc('←'));
	return { text: result, count };
};

/** Математические символы. Порядок: `!=` до `!` и т.д. */
export const convertMathSymbols: Transform = (text, ctx) => {
	let count = 0;
	const inc = (r: string): (() => string) => () => { count++; return r; };
	const set = ctx.settings.mathEnabled;
	let result = text;
	if (enabledInList(set, '!=')) result = result.replace(/!=/g, inc('≠'));
	if (enabledInList(set, '<=')) result = result.replace(/<=/g, inc('≤'));
	if (enabledInList(set, '>=')) result = result.replace(/>=/g, inc('≥'));
	if (enabledInList(set, '+-')) result = result.replace(/\+-/g, inc('±'));
	// Знак умножения: «10 x 5», «10х5» → «10×5».
	// Только между цифрами и только с одной опциональной пробельной позицией —
	// так правило не задевает букву «х» в словах.
	if (enabledInList(set, 'x')) {
		result = result.replace(
			/(\d)[ \u00A0]?[xхXХ][ \u00A0]?(\d)/g,
			(_: string, a: string, b: string) => { count++; return `${a}×${b}`; }
		);
	}
	return { text: result, count };
};

/** (c) → ©, (tm) → ™, (r) → ®. Регистронезависимо. */
export const convertCopyright: Transform = (text) => {
	let count = 0;
	const map: Record<string, string> = { c: '©', tm: '™', r: '®' };
	const result = text.replace(/\((c|tm|r)\)/gi, (_: string, m: string) => {
		count++;
		return map[m.toLowerCase()];
	});
	return { text: result, count };
};

/** Апостроф `'` → `’` (U+2019) между буквами. */
export const convertApostrophe: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/([а-яёa-z])'([а-яёa-z])/gi,
		(_, a, b) => { count++; return `${a}\u2019${b}`; }
	);
	return { text: result, count };
};

/** Двойной знак номера: «№ №» → «№». */
export const convertSymbolsMisc: Transform = (text) => {
	let count = 0;
	text = text.replace(/№\s*№/g, () => { count++; return '№'; });
	return { text, count };
};

/** Удаление BOM в начале текста. alwaysOn — тумблера нет. */
export const removeBOM: Transform = (text) => {
	const cleaned = text.replace(/^\uFEFF/, '');
	return { text: cleaned, count: cleaned !== text ? 1 : 0 };
};

/**
 * Римские числительные (кириллица → латиница).
 * Х (U+0425) → X, х → x, І (U+0406) → I, і → i.
 * Только для последовательностей ≥2 символов из набора.
 * Не трогает С (кириллическая) — слишком частая в тексте.
 */
export const convertRomanNumerals: Transform = (text) => {
	let count = 0;
	const map: Record<string, string> = {
		'Х': 'X', 'х': 'x',
		'І': 'I', 'і': 'i'
	};
	const result = text.replace(
		/([IVXLCDMХхІі]{2,})(?![а-яёa-z])/g,
		(word: string, offset: number, str: string) => {
			// Не часть слова слева (эмуляция lookbehind `[а-яёa-z]`).
			if (offset > 0 && /[а-яёa-z]/.test(str[offset - 1])) return word;
			if (!/[ХхІі]/.test(word)) return word;
			count++;
			return word.split('').map(c => map[c] ?? c).join('');
		}
	);
	return { text: result, count };
};

/** Удаление повторов слова: «и и» → «и». */
export const removeWordRepeats: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/([^а-яёa-z]|^)([а-яёa-z]+)[ \t]+\2(?![а-яёa-z])/gi,
		(_: string, prev: string, w: string) => { count++; return `${prev}${w}`; }
	);
	return { text: result, count };
};

/**
 * Принудительный пробел после знаков `: , ; ! ? …`,
 * если за ними сразу буква (без пробела).
 * Не трогает цифры (`1,5`), точки (`.`) — там сокращения и десятичные.
 */
export const forceSpacesAfterPunct: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/([:,;!?…])(?=[а-яёa-zА-ЯЁ])/g,
		(_, p) => { count++; return `${p} `; }
	);
	return { text: result, count };
};

/**
 * Нормализация NBSP → пробел перед обработкой.
 * Полезно для строгой идемпотентности (все NBSP расставит заново).
 * По умолчанию ВЫКЛЮЧЕНО — теряет пользовательские NBSP.
 */
export const normalizeNbsp: Transform = (text) => {
	let count = 0;
	const result = text.replace(/\u00A0/g, () => { count++; return ' '; });
	return { text: result, count };
};
