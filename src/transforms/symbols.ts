import type { Transform, TransformResult } from '../types';

/** ... → … (три и более точки). «..» не трогаем — это не многоточие. */
export const convertEllipsis: Transform = (text) => {
	let count = 0;
	const result = text.replace(/\.{3,}/g, () => { count++; return '…'; });
	return { text: result, count };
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
