import type { Transform } from '../types';

/** ... → … (три и более точки). «..» не трогаем — это не многоточие. */
export const convertEllipsis: Transform = (text) => {
	let count = 0;
	const result = text.replace(/\.{3,}/g, () => { count++; return '…'; });
	return { text: result, count };
};

/**
 * A6: Повторяющаяся пунктуация.
 *
 *   ???     → ?
 *   !!!     → !
 *   ,,,     → ,
 *   ...     — НЕ трогаем (это convertEllipsis, отдельный тумблер)
 *   !?      → ?!   (стандарт русской типографики — «?!», не «!?»)
 *
 * !? обрабатывается ПОСЛЕ схлопывания, чтобы «!!!?» сначала стало «!?»,
 * потом «?!».
 */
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
	return { text, count };
};

/**
 * Стрелки. Длинные раньше коротких — иначе «-->» матчнется как
 * «-» + «->» и даст «-→» вместо «⟶».
 */
export const convertArrows: Transform = (text) => {
	let count = 0;
	const inc = (replacement: string): (() => string) => () => { count++; return replacement; };
	const result = text
		.replace(/<=>/g, inc('⇔'))
		.replace(/<->/g, inc('↔'))
		.replace(/-->/g, inc('⟶'))
		.replace(/=>/g,  inc('⇒'))
		.replace(/->/g,  inc('→'))
		.replace(/<-/g,  inc('←'));
	return { text: result, count };
};

/** Математические символы. Длинные раньше коротких: «!=» до «!» и т.д. */
export const convertMathSymbols: Transform = (text) => {
	let count = 0;
	const inc = (replacement: string): (() => string) => () => { count++; return replacement; };
	const result = text
		.replace(/!=/g,  inc('≠'))
		.replace(/<=/g,  inc('≤'))
		.replace(/>=/g,  inc('≥'))
		.replace(/\+\-/g, inc('±'));
	return { text: result, count };
};

/** (c) → ©, (tm) → ™, (r) → ®. Регистронезависимо. */
export const convertCopyright: Transform = (text) => {
	let count = 0;
	const map: Record<string, string> = { c: '©', tm: '™', r: '®' };
	const result = text.replace(/\((c|tm|r)\)/gi, (_, m: string) => {
		count++;
		return map[m.toLowerCase()];
	});
	return { text: result, count };
};
