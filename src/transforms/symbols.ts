/**
 * Замены символов: многоточие, пунктуация, стрелки, math, копирайт,
 * апостроф, спецсимволы, римские цифры, повторы, пробелы после знаков.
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
	const repl = (re: RegExp, to: string) => {
		const before = text;
		text = text.replace(re, to);
		if (text !== before) count++;
	};
	repl(/\?{2,}/g, '?');
	repl(/!{2,}/g, '!');
	repl(/,{2,}/g, ',');
	repl(/;{2,}/g, ';');
	repl(/:{2,}/g, ':');
	repl(/!\?/g, '?!');
	repl(/\?…/g, '?..');
	repl(/!…/g, '!..');
	repl(/…,/g, '…');
	return { text, count };
};

/** Стрелки. Порядок: длинные раньше коротких. */
export const convertArrows: Transform = (text) => {
	let count = 0;
	const inc = (r: string): (() => string) => () => { count++; return r; };
	const result = text
		.replace(/<=>/g, inc('⇔')).replace(/<->/g, inc('↔'))
		.replace(/-->/g, inc('⟶')).replace(/=>/g, inc('⇒'))
		.replace(/->/g, inc('→')).replace(/<-/g, inc('←'));
	return { text: result, count };
};

/** Математические символы. Порядок: `!=` до `!` и т.д. */
export const convertMathSymbols: Transform = (text) => {
	let count = 0;
	const inc = (r: string): (() => string) => () => { count++; return r; };
	const result = text
		.replace(/!=/g, inc('≠')).replace(/<=/g, inc('≤'))
		.replace(/>=/g, inc('≥')).replace(/\+-/g, inc('±'));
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

/** Спецсимволы: №№ → №, пробел после …, …,. */
export const convertSymbolsMisc: Transform = (text) => {
	let count = 0;
	text = text.replace(/№\s*№/g, () => { count++; return '№'; });
	text = text.replace(/…,/g, () => { count++; return '…'; });
	text = text.replace(/…(?=[А-ЯЁа-яё])/g, () => { count++; return '… '; });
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
