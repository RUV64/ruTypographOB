import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * A2: Форматирование чисел.
 *
 *   3.14       → 3,14         (1–2 знака после точки, как в typograph-ob)
 *   2345123    → 2 345 123    (5+ значных — через NBSP)
 *   2024       → 2024         (4-значное, похоже на год — НЕ трогаем)
 *   1234       → 1 234        (4-значное вне 1900–2100 — форматируем)
 *   1000       → 1 000        (4-значное вне 1900–2100 — форматируем)
 *
 * Эвристика для 4-значных: не форматируем, если:
 *   • после стоит «г.», «год», «года», «году», «гг.», «лет» → это год;
 *   • перед или после стоит `-`, `.`, `/` → это часть даты;
 *   • 1900 ≤ число ≤ 2100 и нет символа валюты → вероятно год (безопасный дефолт).
 *
 * Осторожно с десятичной точкой:
 *   • `(\d)\.(\d{1,2})\b` — только 1–2 знака после, чтобы не съесть IP
 *     `192.168.1.1` (там 3-значные группы после точки не матчатся).
 *   • С `\b` в конце — `3.141` (3 знака) не трогаем.
 */
export const formatNumbers: Transform = (text) => {
	let count = 0;

	// 1. Десятичная точка → запятая (1–2 знака), не часть IP/версии
	text = text.replace(
		/(?<![\d.])(\d)\.(\d{1,2})\b(?!\.\d)/g,
		(_, a, b) => { count++; return `${a},${b}`; }
	);

	// 2. Разряды для 5+ значных
	text = text.replace(
		/(?<![\d.,])(\d{5,})(?:,(\d+))?(?![\d])/g,
		(_, int, dec) => {
			count++;
			return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (dec ? ',' + dec : '');
		}
	);

	// 3. 4-значные — только если точно не год
	text = text.replace(
		/(?<![\d.,])(\d{4})(?![\d.,])/g,
		(match, int, offset, str) => {
			const num = parseInt(int, 10);
			const after = str.slice(offset + 4, offset + 14);
			const before = str.slice(Math.max(0, offset - 3), offset);
			// Явный год
			if (/^\s*(г\.|год|года|году|гг\.|лет)/i.test(after)) return match;
			// Часть даты
			if (/[-.\/]$/.test(before) || /^[-.\/]/.test(after)) return match;
			// Валюта — это точно не год
			const currency = /^\s*(₽|\$|€|£|руб|USD|EUR)/i.test(after);
			if (!currency && num >= 1900 && num <= 2100) return match;
			count++;
			return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
		}
	);

	return { text, count };
};

/**
 * A3: Валюта.
 *
 *  100 руб.  → 100 ₽
 *  50 RUR    → 50 ₽
 *  50 USD    → 50 $
 *  $100      → 100 $
 *  100$      → 100 $
 *
 * Правила применяются в порядке:
 *   1) текстовые обозначения → символ;
 *   2) символ перед числом → число NBSP символ (переставляем);
 *   3) символ после числа с обычным пробелом → NBSP.
 *
 * NBSP не «переделывается» повторно: `[ \t]*` не матчит NBSP.
 */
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

	// Символ перед числом → число + NBSP + символ
	text = text.replace(
		/([$€₽£])\s*(\d+(?:[.,]\d+)?)/g,
		(_, sym, num) => { count++; return `${num}${NBSP}${sym}`; }
	);
	// Символ после числа с обычным пробелом (или без) → NBSP
	text = text.replace(
		/(\d+(?:[.,]\d+)?)[ \t]*([$€₽£])/g,
		(_, num, sym) => { count++; return `${num}${NBSP}${sym}`; }
	);

	return { text, count };
};

/**
 * A4: Порядковые числительные.
 *
 *  25-ый  → 25-й     10-ой → 10-й
 *  3-ая   → 3-я      1-ое  → 1-е
 *  10-ого → 10-го    5-ому → 5-му
 *
 * Map окончаний:
 *   -ый/ой/ий → -й
 *   -ая/яя    → -я
 *   -ое/ее    → -е
 *   -ые/ие    → -е
 *   -ом/ем/ым/им → -м
 *   -ых/их    → -х
 *   -ого/его  → -го
 *   -ому/ему  → -му
 *   -ую/юю    → -ю
 *
 * `-е` (как в «90-е годы») намеренно не в map: не трогаем.
 */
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
 * A5: ISO-даты.
 *
 *  2023-10-25 → 25.10.2023
 *
 * Lookbehind/lookahead `(?<!\d)` / `(?!\d)` — не трогаем части более
 * длинных чисел (например, `12023-10-25`). Порядок `YYYY-MM-DD`
 * однозначен, поэтому конвертируем без эвристик.
 */
export const convertIsoDates: Transform = (text) => {
	let count = 0;
	text = text.replace(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g, (_, y, m, d) => {
		count++;
		return `${d}.${m}.${y}`;
	});
	return { text, count };
};
