import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * Расширенные NBSP.
 *
 * Включает:
 *   A9 (было): инициалы, §, ¶, P.S./P.P.S., см./им., м²/м³, lpi/dpi.
 *   #77: т. д., т. п., т. е., т. к. — NBSP между.
 *   #81: в. в. → вв.
 *   #92: г.г. → гг.
 *   #86: ООО, ОАО, ЗАО, НИИ, ПБОЮЛ + NBSP.
 */
export const extendedNbsp: Transform = (text) => {
	let count = 0;

	// P.P.S. — до P.S.
	text = text.replace(
		/(?<![а-яёa-z])P\.\s*P\.\s*S\.(?![а-яёa-z])/gi,
		() => { count++; return `P.${NBSP}P.${NBSP}S.`; }
	);
	text = text.replace(
		/(?<![а-яёa-z])P\.\s*S\.(?![а-яёa-z])/gi,
		() => { count++; return `P.${NBSP}S.`; }
	);

	// Инициалы: А.С. Пушкин
	text = text.replace(
		/(?<![а-яёa-z])([А-ЯЁ]\.\s*[А-ЯЁ]\.)\s+([А-ЯЁ][а-яё]+)/g,
		(_, ini, sur) => { count++; return `${ini}${NBSP}${sur}`; }
	);

	// § / ¶
	text = text.replace(/([§¶])\s+/g, (_, s) => { count++; return `${s}${NBSP}`; });

	// #77 т. д., т. п., т. е., т. к. — NBSP между
	text = text.replace(
		/(?<![а-яёa-z])(т\.)\s+(д\.|п\.|е\.|к\.)(?![а-яёa-z])/gi,
		(_, a, b) => { count++; return `${a}${NBSP}${b}`; }
	);

	// #92 г.г. → гг.
	text = text.replace(
		/(?<![а-яёa-z])(г)\.\s*(г)\./gi,
		() => { count++; return 'гг.'; }
	);

	// #81 в. в. → вв.
	text = text.replace(
		/(?<![а-яёa-z])(в)\.\s*(в)\./gi,
		() => { count++; return 'вв.'; }
	);

	// #86 ООО, ОАО, ЗАО, НИИ, ПБОЮЛ + NBSP
	text = text.replace(
		/(?<![а-яёa-z])(ООО|ОАО|ЗАО|НИИ|ПБОЮЛ)\s+(?=[«"А-ЯЁA-Z])/g,
		(_, abbr) => { count++; return `${abbr}${NBSP}`; }
	);

	// см. / им.
	text = text.replace(
		/(?<![а-яёa-z])(см\.|им\.)\s+/gi,
		(_, s) => { count++; return `${s}${NBSP}`; }
	);

	// м² / м³
	text = text.replace(
		/(?<![а-яёa-z])м\s*2(?![а-яёa-z0-9])/gi,
		() => { count++; return 'м²'; }
	);
	text = text.replace(
		/(?<![а-яёa-z])м\s*3(?![а-яёa-z0-9])/gi,
		() => { count++; return 'м³'; }
	);

	// lpi / dpi
	text = text.replace(
		/(\d+)\s+(lpi|dpi)(?![а-яёa-z])/gi,
		(_, num, unit) => { count++; return `${num}${NBSP}${unit}`; }
	);

	// #89: руб. / коп. + NBSP (сработает, только если convertCurrency выключен)
	text = text.replace(
		/(\d)\s+(руб\.?|коп\.?)(?![а-яёa-z])/gi,
		(_, n, u) => { count++; return `${n}${NBSP}${u}`; }
	);


	return { text, count };
};
