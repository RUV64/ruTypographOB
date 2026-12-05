/**
 * Неразрывный дефис (U+2011) — релиз 3.0.
 *
 * Заменяет обычный дефис на неразрывный в словах и обозначениях, которые
 * нежелательно разрывать на границе строк. Правило **выключено по умолчанию**.
 *
 * Что обрабатывается:
 *   • встроенный консервативный набор («из-за», «из-под», «кв.-м», «ж.-д.»);
 *   • приставки «кое-», «кой-» (кое-кто);
 *   • суффиксы «-то», «-либо», «-нибудь», «-таки», «-ка», «-кась» (кто-то);
 *   • пользовательский список (по строке, как «свои ё-слова»).
 *
 * Без lookbehind — границы слова даём захватом предыдущего символа.
 */
import { NB_HYPHEN } from '../constants';
import type { Transform } from '../types';

const BUILTIN_WORDS = ['из-за', 'из-под', 'кв.-м', 'ж.-д.'];
const PREFIXES = ['кое', 'кой'];
const SUFFIXES = ['то', 'либо', 'нибудь', 'таки', 'ка', 'кась'];

function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toNonBreaking(word: string): string {
	return word.split('-').join(NB_HYPHEN);
}

export const convertNonBreakingHyphen: Transform = (text, ctx) => {
	let count = 0;

	// Встроенные слова (по границам слова).
	for (const word of BUILTIN_WORDS) {
		const re = new RegExp(`(^|[^а-яёa-z])(${escapeRegex(word)})(?![а-яёa-z])`, 'gi');
		text = text.replace(re, (_m, pre: string, found: string) => {
			count++;
			return pre + toNonBreaking(found);
		});
	}

	// Приставки «кое-/кой-».
	const prefixRe = new RegExp(`(^|[^а-яёa-z])(${PREFIXES.join('|')})-(?=[а-яё])`, 'gi');
	text = text.replace(prefixRe, (_m, pre: string, prefix: string) => {
		count++;
		return `${pre}${prefix}${NB_HYPHEN}`;
	});

	// Суффиксы «-то/-либо/…».
	const suffixRe = new RegExp(`([а-яё]+)-(${SUFFIXES.join('|')})(?![а-яё])`, 'gi');
	text = text.replace(suffixRe, (_m, word: string, suffix: string) => {
		count++;
		return `${word}${NB_HYPHEN}${suffix}`;
	});

	// Пользовательский список.
	for (const raw of (ctx.settings.nbHyphenList || '').split('\n')) {
		const word = raw.trim();
		if (!word || word.startsWith('#')) continue;
		const re = new RegExp(`(^|[^а-яёa-z])(${escapeRegex(word)})(?![а-яёa-z])`, 'gi');
		text = text.replace(re, (_m, pre: string, found: string) => {
			count++;
			return pre + toNonBreaking(found);
		});
	}

	return { text, count };
};
