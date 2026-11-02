import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * Склейка предлогов/союзов со следующим словом.
 * (?<![а-яё]) заменяет \b — в JS \b не работает с кириллицей.
 */
export const joinFunctionWords: Transform = (text) => {
	const funcWords = 'в|на|под|со|для|от|до|из|к|у|и|а|но|или|же|бы|ли|про|с|о|об|без|через|между|над|перед|при|не|ни';
	const regex = new RegExp(
		`(?<![а-яё])(${funcWords})\\s+(?!(?:${funcWords})(?:\\s|$))(?=[а-яёa-z])`,
		'gi'
	);
	let count = 0;
	const result = text.replace(regex, (_, p1: string) => {
		count++;
		return `${p1}${NBSP}`;
	});
	return { text: result, count };
};

/**
 * Частицы «бы», «ли», «же» приклеиваются к предыдущему слову.
 * [ \t]+ (а не \s+) — не склеиваем через перевод строки.
 */
export const joinParticles: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/([а-яё])[ \t]+(бы|ли|же)(?![а-яё])/gi,
		(_, p1: string, p2: string) => {
			count++;
			return `${p1}${NBSP}${p2}`;
		}
	);
	return { text: result, count };
};

/**
 * Адресные части с номером. Два прохода:
 *   1) ключевые слова (дом, улица, ...) регистронезависимо;
 *   2) имена собственные — строго с заглавной, с фильтром «не в начале
 *      строки / не после конца предложения».
 */
export const joinAddressParts: Transform = (text) => {
	let count = 0;
	const keywords = 'дом|корпус|строение|квартира|офис|ул\\.?|улица|проспект\\.?|пр\\.?|переулок\\.?|пер\\.?|бульвар\\.?|б-р\\.?|наб\\.?|набережная|шоссе|пл\\.?|площадь|проезд|тупик|аллея';
	text = text.replace(
		new RegExp(
			`(?<![а-яё])(${keywords})\\s+(\\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])`,
			'gi'
		),
		(_, p1: string, p2: string) => { count++; return `${p1}${NBSP}${p2}`; }
	);
	text = text.replace(
		/(?<!^)(?<![.!?;:…]\s)([А-ЯЁ][а-яё]{2,})\s+(\d+[а-яёА-ЯЁ]?)(?![а-яёА-ЯЁ0-9])/g,
		(_, p1: string, p2: string) => { count++; return `${p1}${NBSP}${p2}`; }
	);
	return { text, count };
};

/**
 * Ссылки на номер/страницу/раздел: № 5, § 3, стр. 10, рис. 2,
 * табл. 4, г. 2024, в. 5.
 * Не включает «с.» (село/страница) и «п.» — слишком неоднозначны.
 */
export const joinReferences: Transform = (text) => {
	let count = 0;
	const regex = /(?<![а-яё])(№|§|стр\.|рис\.|табл\.|г\.|в\.)[ \t]+(\d+)/gi;
	const result = text.replace(regex, (_, p1: string, p2: string) => {
		count++;
		return `${p1}${NBSP}${p2}`;
	});
	return { text: result, count };
};

/**
 * Число + единица измерения.
 * Порядок альтернаций важен: длинные раньше коротких.
 * °[CcСс] — латинская и кириллическая C/с.
 */
export const joinUnits: Transform = (text) => {
	const units = 'процентов|кг|мл|мм|см|км\\/ч|м\\/с|байт|Мб|Гб|Тб|Кб|км|руб|г|т|л|м|°[CcСс]|°|%|₽|\\$|€';
	const regex = new RegExp(`(\\d+)\\s*(${units})(?![а-яёa-z])`, 'gi');
	let count = 0;
	const result = text.replace(regex, (_, p1: string, p2: string) => {
		count++;
		return `${p1}${NBSP}${p2}`;
	});
	return { text: result, count };
};

/**
 * Число + слово (5 лет, 2024 год, 5–6 лет).
 * \s+ (не \s*) — «5лет» не трогаем: без пробела это опечатка.
 * (?![а-яё]) — критично для альтернации год|года|лет.
 */
export const joinNumberWords: Transform = (text) => {
	const words = 'год|года|лет|месяц|месяца|месяцев|неделя|недели|недель|день|дня|дней|час|часа|часов|минута|минуты|минут|секунда|секунды|секунд|раз|раза|процент|процента|процентов|человек|человека|людей|штука|штуки|штук|тысяч|тысячи|миллионов|миллиардов';
	const regex = new RegExp(
		`(\\d+(?:[.,]\\d+)?(?:\\s*[-–—]\\s*\\d+(?:[.,]\\d+)?)?)\\s+(${words})(?![а-яё])`,
		'gi'
	);
	let count = 0;
	const result = text.replace(regex, (_, p1: string, p2: string) => {
		count++;
		return `${p1}${NBSP}${p2}`;
	});
	return { text: result, count };
};

/** Слово + аббревиатура в скобках (только один токен в скобках). */
export const joinParentheses: Transform = (text) => {
	const regex = /([а-яёa-z0-9]+)\s+\(([а-яёa-z0-9]+)\)/gi;
	let count = 0;
	const result = text.replace(regex, (_, p1: string, p2: string) => {
		count++;
		return `${p1}${NBSP}(${p2})`;
	});
	return { text: result, count };
};
