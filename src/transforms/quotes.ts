/**
 * Кавычки с поддержкой вложенности (произвольной глубины) и live-режима.
 *
 * Основной алгоритм — конечный автомат по символам:
 *   • отслеживаем `depth` (уровень вложенности);
 *   • ASCII `"` заменяем на «/» (depth 0) или „/“ (depth > 0);
 *   • уже типографские «» „“ ” — только учитываем в `depth`, не заменяем.
 *
 * Сентинел курсора (SENTINEL = \uE003):
 *   live-режим добавляет его в строку как маркер позиции курсора.
 *   prevReal / nextReal пропускают сентинел при проверке контекста,
 *   но копируют в вывод как обычный символ (см. else-ветку).
 *
 * Сброс `depth` на пустой строке (\n\n):
 *   незакрытая кавычка в одном абзаце не ломает все последующие.
 */
import type { Transform } from '../types';

/** Сентинел курсора из live-режима. Не должен влиять на решение. */
const SENTINEL = '\uE003';

/** Ближайший «реальный» символ слева (пропуская сентинелы). */
function prevReal(chars: string[], from: number): string {
	for (let j = from; j >= 0; j--) {
		if (chars[j] !== SENTINEL) return chars[j];
	}
	return '';
}

/** Ближайший «реальный» символ справа (пропуская сентинелы). */
function nextReal(chars: string[], from: number): string {
	for (let j = from; j < chars.length; j++) {
		if (chars[j] !== SENTINEL) return chars[j];
	}
	return '';
}

export const convertQuotes: Transform = (text) => {
	let count = 0;
	let depth = 0;
	const chars = [...text];
	const out: string[] = [];

	for (let i = 0; i < chars.length; i++) {
		const c = chars[i];

		// ─── Уже типографские кавычки ─────────────────────────────
		// Только учитываем в depth, не заменяем.
		if (c === '«' || c === '„') {
			depth++;
			out.push(c);
		} else if (c === '»' || c === '“' || c === '”') {
			depth = Math.max(0, depth - 1);
			out.push(c);
		}
		// ─── ASCII-кавычка ────────────────────────────────────────
		else if (c === '"') {
			const prev = prevReal(chars, i - 1);
			const next = nextReal(chars, i + 1);

			// Определяем: открывающая или закрывающая.
			//
			// Правила (в порядке приоритета):
			//   1. depth 0 — всегда открывающая (начало пары).
			//   2. prev = « или \uE001 (HTML-маска) — открывающая
			//      (после внешней открывающей начинается вложенная).
			//   3. prev = пробел/скобка, next = не закрывающий —
			//      классика «текст "цитата"».
			//   4. depth = 1, prev = content, next = content —
			//      пользователь начинает вложенные сразу после content
			//      внутри «».
			//   5. иначе — закрывающая.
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
		}
		// ─── Остальное копируем как есть ──────────────────────────
		else {
			out.push(c);
		}

		// Сброс вложенности на пустой строке (разрыв абзаца).
		if (c === '\n' && chars[i + 1] === '\n') {
			depth = 0;
		}
	}

	return { text: out.join(''), count };
};
