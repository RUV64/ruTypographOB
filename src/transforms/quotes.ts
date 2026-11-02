import { NBSP } from '../constants';
import type { Transform } from '../types';

/**
 * «- Привет» → «—\u00A0Привет» в начале строки.
 * Только перед заглавной / кавычкой — markdown-список со строчной
 * не тронет. Список с заглавной («- Купить хлеб») ошибочно превратится
 * в тире — компромисс, описан в настройках.
 */
export const convertDialogueDashes: Transform = (text) => {
	let count = 0;
	const result = text.replace(/^-[ \t]+([А-ЯЁA-Z«"])/gm, (_, p1: string) => {
		count++;
		return `—${NBSP}${p1}`;
	});
	return { text: result, count };
};

/**
 * Прямые "..." → «...». Работает перед знаками препинания
 * и в начале строки. Вложенные кавычки не поддерживаются.
 */
export const convertQuotes: Transform = (text) => {
	let count = 0;
	const result = text.replace(
		/(^|[^а-яёa-z0-9"])"([^"\n]+)"(?=[^а-яёa-z0-9"]|$)/gi,
		(_, p1: string, p2: string) => {
			count++;
			return `${p1}«${p2}»`;
		}
	);
	return { text: result, count };
};
