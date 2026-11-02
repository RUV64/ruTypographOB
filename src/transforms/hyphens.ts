import { SHY } from '../constants';
import type { Transform } from '../types';

/**
 * Мягкие переносы внутри длинных слов.
 *
 *   [а-яё\u00AD]+         — буквы (включая SHY для идемпотентности)
 *   (?:-[а-яё\u00AD]+)*   — «дефис + буквы» для «какой-то», «когда-нибудь»
 *
 * Hypher плохо понимает составные через дефис — split('-') + обработка
 * каждой части отдельно + join('-').
 *
 * includes(SHY) — идемпотентность. Благодаря toUnicode() в начале
 * пайплайна здесь всегда SHY, даже если на выходе HTML-формат.
 */
export const addSoftHyphens: Transform = (text, ctx) => {
	const minLen = ctx.settings.minWordLength;
	let count = 0;
	const result = text.replace(/([а-яё\u00AD]+(?:-[а-яё\u00AD]+)*)/gi, (word) => {
		if (word.includes(SHY)) return word;
		const processed = word.split('-').map(part => {
			if (part.length < minLen) return part;
			const hyphenated = ctx.hypher.hyphenate(part);
			if (hyphenated.length === 1) return part;
			return hyphenated.join(SHY);
		}).join('-');
		if (processed !== word) count++;
		return processed;
	});
	return { text: result, count };
};
