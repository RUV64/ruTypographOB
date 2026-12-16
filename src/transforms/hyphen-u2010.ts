/**
 * «Настоящий» дефис U+2010 — релиз 3.0.
 *
 * Заменяет дефис-минус (U+002D) на типографский дефис U+2010 внутри слов
 * (между буквами): «научно-исследовательский», «по-русски». Правило
 * **выключено по умолчанию**: часть шрифтов и поиск работают с U+002D.
 *
 * Между цифрами и по краям слов не трогает (для этого — отдельные правила).
 * Lookahead (не lookbehind) — совместимо с iOS < 16.4.
 */
import { HYPHEN_2010 } from '../constants';
import type { Transform } from '../types';

export const convertHyphenU2010: Transform = (text) => {
	let count = 0;
	text = text.replace(/([а-яёА-ЯЁa-zA-Z])-(?=[а-яёА-ЯЁa-zA-Z])/g, (_match, prev: string) => {
		count++;
		return `${prev}${HYPHEN_2010}`;
	});
	return { text, count };
};
