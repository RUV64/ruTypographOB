import type { Transform } from '../types';

/** Сентинел курсора из live-режима. Не должен влиять на решение. */
const SENTINEL = '\uE003';

function prevReal(chars: string[], from: number): string {
	for (let j = from; j >= 0; j--) {
		if (chars[j] !== SENTINEL) return chars[j];
	}
	return '';
}

function nextReal(chars: string[], from: number): string {
	for (let j = from; j < chars.length; j++) {
		if (chars[j] !== SENTINEL) return chars[j];
	}
	return '';
}

/**
 * Кавычки с поддержкой вложенности (произвольной глубины) и live-режима.
 *
 * Правила для ASCII `"`:
 *
 *   1. depth === 0                → открыть `«` (всегда — начало пары)
 *   2. prev === '«' или '\uE001'  → открыть `„` (после outer-открытия или HTML-маски)
 *   3. prev — пробел/скобка,      → открыть `„` (классика: «текст "цитата"»)
 *      next — не закрывающий
 *   4. depth === 1, prev content, → открыть `„` (пользователь начинает вложенные
 *      next content                сразу после content внутри `«»`)
 *   5. иначе                      → закрыть `“` / `»`
 *
 * Открытие: depth 0 → «, depth > 0 → „. Закрытие: depth 0 → », depth > 0 → “.
 *
 * Сброс на пустой строке (\n\n): незакрытая кавычка в одном абзаце
 * не ломает все последующие.
 *
 * Сентинел \uE003 (курсор live-режима) пропускается в prevReal/nextReal
 * и копируется в вывод как обычный символ.
 */
export const convertQuotes: Transform = (text) => {
	let count = 0;
	let depth = 0;
	const chars = [...text];
	const out: string[] = [];

	for (let i = 0; i < chars.length; i++) {
		const c = chars[i];

		if (c === '«' || c === '„') {
			depth++;
			out.push(c);
		} else if (c === '»' || c === '“' || c === '”') {
			depth = Math.max(0, depth - 1);
			out.push(c);
		} else if (c === '"') {
			const prev = prevReal(chars, i - 1);
			const next = nextReal(chars, i + 1);

			let isOpening: boolean;
			if (depth === 0) {
				isOpening = true;
			} else if (prev === '«' || prev === '\uE001') {
				isOpening = true;
			} else if (
				/[\s(\[{]/.test(prev) &&
				next !== '' &&
				!/[\s.,;:!?…)\]»“”"]/.test(next)
			) {
				isOpening = true;
			} else if (
				depth === 1 &&
                /[а-яёa-z0-9]/i.test(prev) &&
                (next === '»' || /[а-яёa-z0-9]/i.test(next))
			) {
				isOpening = true;
			} else {
				isOpening = false;
			}

			if (isOpening) {
				out.push(depth === 0 ? '«' : '„');
				depth++;
			} else {
				depth = Math.max(0, depth - 1);
				out.push(depth === 0 ? '»' : '“');
			}
			count++;
		} else {
			out.push(c);
		}

		if (c === '\n' && chars[i + 1] === '\n') {
			depth = 0;
		}
	}

	return { text: out.join(''), count };
};
