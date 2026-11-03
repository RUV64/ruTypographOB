import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * A9: расширенные неразрывные пробелы.
 *
 *   А.С. Пушкин          → А.С.\u00A0Пушкин
 *   § 5, ¶ 3             → §\u00A05, ¶\u00A03
 *   P.S., P.P.S.         → P.\u00A0S., P.\u00A0P.\u00A0S.
 *   см. 5, им. Пушкина   → см.\u00A05, им.\u00A0Пушкина
 *   м2, м3               → м²\u00A0(без NBSP — символ приклеен),
 *                          а перед lpi/dpi — NBSP
 *   100 lpi, 300 dpi     → 100\u00A0lpi, 300\u00A0dpi
 *
 * Порядок внутри правила:
 *   1) P.P.S. до P.S. — иначе P.S. съест хвост от P.P.S.
 *   2) Инициалы — до общей точки, чтобы не путать с сокращениями.
 *   3) § / ¶
 *   4) см. / им.
 *   5) м² / м³
 *   6) lpi / dpi
 */
export const extendedNbsp: Transform = (text) => {
	let count = 0;

	// 1. P.P.S. — до P.S.
	text = text.replace(
		/(?<![а-яёa-z])P\.\s*P\.\s*S\.(?![а-яёa-z])/gi,
		() => { count++; return `P.${NBSP}P.${NBSP}S.`; }
	);
	text = text.replace(
		/(?<![а-яёa-z])P\.\s*S\.(?![а-яёa-z])/gi,
		() => { count++; return `P.${NBSP}S.`; }
	);

	// 2. Инициалы: «А.С. Пушкин», «А. С. Пушкин»
	text = text.replace(
		/(?<![а-яёa-z])([А-ЯЁ]\.\s*[А-ЯЁ]\.)\s+([А-ЯЁ][а-яё]+)/g,
		(_, ini, sur) => { count++; return `${ini}${NBSP}${sur}`; }
	);

	// 3. § / ¶
	text = text.replace(/([§¶])\s+/g, (_, s) => { count++; return `${s}${NBSP}`; });

	// 4. см. / им.
	text = text.replace(
		/(?<![а-яёa-z])(см\.|им\.)\s+/gi,
		(_, s) => { count++; return `${s}${NBSP}`; }
	);

	// 5. м² / м³ — символ приклеиваем, NBSP не нужен (надстрочный)
	text = text.replace(
		/(?<![а-яёa-z])м\s*2(?![а-яёa-z0-9])/gi,
		() => { count++; return 'м²'; }
	);
	text = text.replace(
		/(?<![а-яёa-z])м\s*3(?![а-яёa-z0-9])/gi,
		() => { count++; return 'м³'; }
	);

	// 6. lpi / dpi — NBSP перед единицей
	text = text.replace(
		/(\d+)\s+(lpi|dpi)(?![а-яёa-z])/gi,
		(_, num, unit) => { count++; return `${num}${NBSP}${unit}`; }
	);

	return { text, count };
};
