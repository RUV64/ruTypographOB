/**
 * Контекстные правила ёфикатора (релиз 3.0, §4).
 *
 * Омографы вроде «все/всё» убраны из словаря (ё зависит от контекста).
 * Здесь — консервативный набор устойчивых фраз, где «все» однозначно → «всё».
 * Правило **выключено по умолчанию** (агрессивное), включается отдельно.
 *
 * Без lookbehind (важно для iOS < 16.4): границу слова даём захватом
 * предыдущего символа. Регистр первой буквы сохраняется.
 */
import type { Transform } from '../types';

/** Хвосты, перед которыми «все» читается как «всё». */
const TAILS = [
	'равно', 'ещё', 'еще', 'же', 'таки', 'это', 'то',
	'время', 'бы', 'лучшее', 'хорошо', 'кончено', 'сначала', 'понятно'
];

/** Личные местоимения — контекст для «берет» → «берёт». */
const PRONOUNS = 'я|ты|он|она|оно|мы|вы|они';

export const applyYoContext: Transform = (text) => {
	let count = 0;

	// «все» + устойчивый хвост → «всё» (разделитель — пробел/NBSP или дефис).
	const reAll = new RegExp(
		`(^|[^а-яёА-ЯЁ])([Вв])се([ \\u00A0-])(${TAILS.join('|')})(?![а-яёА-ЯЁ])`,
		'g'
	);
	text = text.replace(reAll, (_match, pre: string, first: string, sep: string, tail: string) => {
		count++;
		return `${pre}${first === 'В' ? 'Всё' : 'всё'}${sep}${tail}`;
	});

	// Местоимение + «берет» → «берёт» (он берёт). Без lookbehind.
	const reBeret = new RegExp(`(^|[^а-яёА-ЯЁ])(${PRONOUNS})([ \\u00A0])(берет)(?![а-яёА-ЯЁ])`, 'gi');
	text = text.replace(reBeret, (_match, pre: string, pronoun: string, sep: string) => {
		count++;
		return `${pre}${pronoun}${sep}берёт`;
	});

	// «мы шлем» → «мы шлём» (омограф: шлем-шлема vs шлём-отправляем).
	const reShlem = new RegExp('(^|[^а-яёА-ЯЁ])([Мм]ы)([ \\u00A0])шлем(?![а-яёА-ЯЁ])', 'g');
	text = text.replace(reShlem, (_match, pre: string, pronoun: string, sep: string) => {
		count++;
		return `${pre}${pronoun}${sep}шлём`;
	});

	return { text, count };
};
