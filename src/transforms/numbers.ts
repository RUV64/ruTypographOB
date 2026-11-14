import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * Форматирование чисел:
 *   • десятичная точка → запятая (1–2 знака после, не IP);
 *   • разряды для 5+ значных (2 345 123);
 *   • 4-значные — только если не год/дата (1900–2100).
 */
export const formatNumbers: Transform = (text) => {
	let count = 0;

	text = text.replace(
		/(?<![\d.])(\d)\.(\d{1,2})\b(?!\.\d)/g,
		(_, a, b) => { count++; return `${a},${b}`; }
	);

	text = text.replace(
		/(?<![\d.,])(\d{5,})(?:,(\d+))?(?![\d])/g,
		(_, int, dec) => {
			count++;
			return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (dec ? ',' + dec : '');
		}
	);

	text = text.replace(
		/(?<![\d.,])(\d{4})(?![\d.,])/g,
		(match, int, offset, str) => {
			const num = parseInt(int, 10);
			const after = str.slice(offset + 4, offset + 14);
			const before = str.slice(Math.max(0, offset - 3), offset);
			if (/^\s*(г\.|год|года|году|гг\.|лет)/i.test(after)) return match;
			if (/[-.\/]$/.test(before) || /^[-.\/]/.test(after)) return match;
			const currency = /^\s*(₽|\$|€|£|руб|USD|EUR)/i.test(after);
			if (!currency && num >= 1900 && num <= 2100) return match;
			count++;
			return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
		}
	);

	return { text, count };
};

/** Валюта: 100 руб. → 100 ₽, $100 → 100 $, 50 USD → 50 $. */
export const convertCurrency: Transform = (text) => {
	let count = 0;

	text = text.replace(
		/(\d+(?:[.,]\d+)?)\s*(?:руб\.?|RUR|RUB)(?![а-яёa-z])/gi,
		(_, num) => { count++; return `${num}${NBSP}₽`; }
	);
	text = text.replace(
		/(\d+(?:[.,]\d+)?)\s*USD(?![а-яёa-z])/gi,
		(_, num) => { count++; return `${num}${NBSP}$`; }
	);
	text = text.replace(
		/(\d+(?:[.,]\d+)?)\s*EUR(?![а-яёa-z])/gi,
		(_, num) => { count++; return `${num}${NBSP}€`; }
	);

	text = text.replace(
		/([$€₽£])\s*(\d+(?:[.,]\d+)?)/g,
		(_, sym, num) => { count++; return `${num}${NBSP}${sym}`; }
	);
	text = text.replace(
		/(\d+(?:[.,]\d+)?)[ \t]*([$€₽£])/g,
		(_, num, sym) => { count++; return `${num}${NBSP}${sym}`; }
	);

	return { text, count };
};

/** Порядковые: 25-ый → 25-й, 10-ого → 10-го. */
export const fixOrdinals: Transform = (text) => {
	let count = 0;
	const map: Record<string, string> = {
		'ый': 'й', 'ой': 'й', 'ий': 'й',
		'ая': 'я', 'яя': 'я',
		'ое': 'е', 'ее': 'е',
		'ые': 'е', 'ие': 'е',
		'ом': 'м', 'ем': 'м', 'ым': 'м', 'им': 'м',
		'ых': 'х', 'их': 'х',
		'ого': 'го', 'его': 'го',
		'ому': 'му', 'ему': 'му',
		'ую': 'ю', 'юю': 'ю'
	};
	text = text.replace(
		/(\d+)-(ый|ой|ий|ая|яя|ое|ее|ые|ие|ом|ем|ым|им|ых|их|ого|его|ому|ему|ую|юю)(?![а-яёa-z])/gi,
		(match, num, end) => {
			const mapped = map[end.toLowerCase()];
			if (!mapped) return match;
			count++;
			return `${num}-${mapped}`;
		}
	);
	return { text, count };
};

/**
 * ISO-даты + lowercase месяцев/дней недели:
 *   2023-10-25 → 25.10.2023
 *   2 Мая      → 2 мая
 *   5 Сентября → 5 сентября
 */
export const convertIsoDates: Transform = (text) => {
	let count = 0;

	text = text.replace(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g, (_, y, m, d) => {
		count++;
		return `${d}.${m}.${y}`;
	});

	const months = 'Январ[ья]|Феврал[ья]|Марта?|Апрел[ья]|Ма[йя]|Июн[ья]|Июл[ья]|Августа?|Сентябр[ья]|Октябр[ья]|Ноябр[ья]|Декабр[ья]';
	const weekdays = 'Понедельник[а]?|Вторник[а]?|Сред[аыу]|Четверг[а]?|Пятниц[аыу]|Суббот[аыу]|Воскресень[яе]';

	text = text.replace(
		new RegExp(`(?<!\\d)(\\d{1,2})\\s+(${months}|${weekdays})(?![а-яё])`, 'g'),
		(_, num, w) => { count++; return `${num} ${w.toLowerCase()}`; }
	);

	return { text, count };
};

/** Млн/млрд NBSP: 5 млн → 5\u00A0млн. */
export const joinMillionsNbsp: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/(\d)\s*(тыс\.?|млн|млрд|трлн)(?![а-яёa-z])/gi,
		(_, num, unit) => { count++; return `${num}${NBSP}${unit}`; }
	);
	return { text: result, count };
};

/** Телефоны: 8 (800) 555-55-50 → +7 (800) 555-55-50. */
export const convertPhones: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/(\+7|8)[\s-]*\(?(\d{3,4})\)?\s*-?\s*(\d{3})\s*-?\s*(\d{2})\s*-?\s*(\d{2})/g,
		(_, code, area, a, b, c) => {
			if (code === '+7' && area.length === 3) return `+7 (${area}) ${a}-${b}-${c}`;
			count++;
			return `+7 (${area}) ${a}-${b}-${c}`;
		}
	);
	return { text: result, count };
};

/**
 * #9 (Волна 2): NBSP между числом и ЛЮБЫМ следующим словом на кириллице.
 *
 *   5 грамм   → 5\u00A0грамм
 *   15 июля   → 15\u00A0июля
 *
 * Специфичные случаи (год, лет, кг, мая) уже обработаны ранее
 * через joinNumberWords, joinUnits, joinMillionsNbsp — там count = 0,
 * так как NBSP уже стоит (наследие идемпотентности: `[ \t]+`
 * не матчит NBSP).
 *
 * Латиница не трогается: `5 a` — это может быть `5 a.m.`, `5 apples`
 * и т.п., где NBSP не всегда уместен.
 */
export const joinNumberAnyWord: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/(\d)[ \t]+([а-яёА-ЯЁ])/g,
		(_, num, letter) => { count++; return `${num}${NBSP}${letter}`; }
	);
	return { text: result, count };
};

/**
 * #14–15 (Волна 2): NBSP перед последним коротким словом/числом
 * в предложении.
 *
 *   «за 5.»   → «за\u00A05.»
 *   «и вот.»  → «и\u00A0вот.»
 *
 * Только для 1–2-значных чисел и 1–3-буквенных слов в конце
 * предложения (`.` `!` `?` или конец строки). Не трогает
 * середину предложения — там правило слишком агрессивно.
 */
/**
 * #14–15: NBSP перед последним коротким словом/числом в предложении.
 *
 *   «за 5.»      → «за\u00A05.»
 *   «и вот.»     → «и\u00A0вот.»
 *   «он сказал. Потом» → «…сказал. Потом» (не трогается)
 *
 * ВАЖНО: правило ловит ТОЛЬКО настоящий конец предложения:
 *   • для чисел — `[.!?]`, НЕ перед цифрой (не дата `25.10.2023`);
 *   • для коротких слов — `[.!?]`, после которых пробел + заглавная
 *     буква или конец строки (новое предложение).
 *
 * Не трогает сокращения `кв.`, `стр.`, `г.`, `т. д.` — у них после
 * точки идёт строчная буква или цифра, а не заглавная.
 */
/**
 * #14–15 (Волна 2): NBSP перед последним коротким словом/числом
 * в предложении.
 *
 *   «за 5.»       → «за\u00A05.»
 *   «и вот.»      → «и\u00A0вот.»
 *   «25.10.2023»  → НЕ трогается (это дата, не конец предложения)
 *   «кв. 5»       → НЕ трогается (сокращение, после точки цифра)
 *
 * Число (1–2 цифры):
 *   `(?!\d)` — после `[.!?]` не должно идти цифры.
 *   Это отсекает `25.10.2023` (после `.` → `1`, цифра),
 *   `3,14` (после `,` не матчится по `[.!?]`).
 *
 * Слово (1–3 буквы):
 *   `(?=\s+[А-ЯЁ]|\s*$)` — после `[.!?]` должно быть
 *   пробел + заглавная (новое предложение) ИЛИ конец строки.
 *   `кв. 5` — после `.` → ` 5` — не заглавная → пропуск.
 */
export const sentenceEndNbsp: Transform = (text) => {
	let count = 0;

	// Число (1–2 цифры) в конце предложения
	text = text.replace(
		/ ([0-9]{1,2})([.!?])(?!\d)/g,
		(_, n, e) => { count++; return `${NBSP}${n}${e}`; }
	);

	// Короткое слово (1–3 буквы) в конце предложения
	text = text.replace(
		/ ([а-яё]{1,3})([.!?])(?=\s+[А-ЯЁ]|\s*$)/gim,
		(_, w, e) => { count++; return `${NBSP}${w}${e}`; }
	);

	return { text, count };
};
