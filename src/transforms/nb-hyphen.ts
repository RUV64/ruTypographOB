/**
 * Неразрывный дефис (U+2011) — релиз 3.0.
 *
 * Заменяет обычный дефис на неразрывный в словах и обозначениях, которые
 * нежелательно разрывать на границе строк. Правило **выключено по умолчанию**.
 *
 * Что обрабатывается:
 *   • встроенный список слов (частицы, наречия, пары, аббревиатуры);
 *   • приставки «кое-», «кой-», «по-», «во-»;
 *   • суффиксы «-то», «-либо», «-нибудь», «-таки», «-ка», «-кась»;
 *   • шаблоны: модели/индексы (Ил-76, COVID-19, B-12), наращения числительных
 *     (5-й, 1-го, 100-летие), латиница+слово (web-сайт, IT-специалист);
 *   • пользовательский список (по строке, как «свои ё-слова»).
 *
 * Без lookbehind — границы слова даём захватом предыдущего символа.
 */
import { NB_HYPHEN } from '../constants';
import type { Transform } from '../types';

/** Встроенный список слов и обозначений (сравнение без учёта регистра). */
const BUILTIN_WORDS = [
	// Частицы -то / -либо / -нибудь / -ка / -таки
	'кто-то', 'что-то', 'где-то', 'когда-то', 'почему-то', 'зачем-то', 'как-то', 'какой-то', 'чей-то',
	'кто-нибудь', 'что-нибудь', 'где-нибудь', 'когда-нибудь', 'какой-нибудь',
	'кто-либо', 'что-либо', 'какой-либо', 'всё-таки', 'как-никак', 'ну-ка', 'скажи-ка', 'дай-ка',
	// Наречия с однобуквенными приставками
	'во-первых', 'во-вторых', 'в-третьих', 'в-четвёртых', 'в-четвертых', 'в-пятых', 'в-последних',
	'по-моему', 'по-твоему', 'по-нашему', 'по-вашему',
	'по-русски', 'по-английски', 'по-немецки',
	'по-новому', 'по-старому', 'по-прежнему', 'по-хорошему',
	// Пары и междометия
	'из-за', 'из-под', 'по-над', 'по-за', 'точь-в-точь', 'бок-о-бок', 'еле-еле', 'чуть-чуть',
	// Аббревиатуры и обозначения
	'т.-е.', 'к-т', 'р-н', 'о-в', 'ж.-д.', 'с.-х.', 'кв.-м',
	'с.-петербург', 'санкт-петербург',
	'web-сайт', 'it-специалист', 'pr-менеджер', 'vip-персона'
];

const PREFIXES = ['кое', 'кой', 'по', 'во'];
const SUFFIXES = ['то', 'либо', 'нибудь', 'таки', 'ка', 'кась'];

function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toNonBreaking(word: string): string {
	return word.split('-').join(NB_HYPHEN);
}

export const convertNonBreakingHyphen: Transform = (text, ctx) => {
	let count = 0;

	// 1. Встроенные слова.
	for (const word of BUILTIN_WORDS) {
		const re = new RegExp(`(^|[^а-яёa-z])(${escapeRegex(word)})(?![а-яёa-z])`, 'gi');
		text = text.replace(re, (_m, pre: string, found: string) => {
			count++;
			return pre + toNonBreaking(found);
		});
	}

	// 2. Приставки «кое-/кой-/по-/во-».
	const prefixRe = new RegExp(`(^|[^а-яёa-z])(${PREFIXES.join('|')})-(?=[а-яё])`, 'gi');
	text = text.replace(prefixRe, (_m, pre: string, prefix: string) => {
		count++;
		return `${pre}${prefix}${NB_HYPHEN}`;
	});

	// 3. Суффиксы «-то/-либо/-нибудь/-таки/-ка/-кась».
	const suffixRe = new RegExp(`([а-яё]+)-(${SUFFIXES.join('|')})(?![а-яё])`, 'gi');
	text = text.replace(suffixRe, (_m, word: string, suffix: string) => {
		count++;
		return `${word}${NB_HYPHEN}${suffix}`;
	});

	// 4. Модели/индексы: буквы-цифры (Ил-76, Ту-154, COVID-19, Омега-3, B-12).
	text = text.replace(/(^|[^а-яёa-z0-9])([a-zа-яё][a-zа-яё0-9]{0,7})-(\d)/gi, (_m, pre: string, letters: string, digit: string) => {
		count++;
		return `${pre}${letters}${NB_HYPHEN}${digit}`;
	});

	// 5. Наращения числительных: цифры-буквы (5-й, 1-го, 20-е, 100-летие).
	text = text.replace(/(\d+)-([а-яё]{1,8})(?![а-яё])/gi, (_m, num: string, tail: string) => {
		count++;
		return `${num}${NB_HYPHEN}${tail}`;
	});

	// 6. Латиница+слово (web-сайт, IT-специалист, PR-менеджер, VIP-персона).
	text = text.replace(/(^|[^а-яёa-z])([a-z]{1,6})-(?=[а-яё])/gi, (_m, pre: string, latin: string) => {
		count++;
		return `${pre}${latin}${NB_HYPHEN}`;
	});

	// 7. Пользовательский список.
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
