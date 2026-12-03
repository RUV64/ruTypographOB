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
 * Защищённые регионы (protect → \uE000N\uE001):
 *   \uE001 — конец ЛЮБОГО плейсхолдера (ссылка, код, HTML, формула),
 *   а не признак вложенной кавычки. prevReal заменяет весь плейсхолдер
 *   на PROTECTED, после чего решение принимается по правому контексту:
 *   кавычка перед концом строки/знаком закрывает цитату, иначе открывает
 *   вложенную. Так `«[ссылка](url)" → «[ссылка](url)»`, а
 *   `«<span>"текст"</span>» → «<span>„текст“</span>»`.
 *
 * Сброс `depth` на пустой строке (\n\n):
 *   незакрытая кавычка в одном абзаце не ломает все последующие.
 */
import type { Transform, RushyfenSettings } from '../types';

/** Сентинел курсора из live-режима. Не должен влиять на решение. */
const SENTINEL = '\uE003';

/** Пары кавычек по стилю: внешние и вложенные. */
const QUOTE_GLYPHS: Record<RushyfenSettings['quoteStyle'], {
	open: string; close: string; nestedOpen: string; nestedClose: string;
}> = {
	guillemets: { open: '«', close: '»', nestedOpen: '„', nestedClose: '“' },
	german: { open: '„', close: '“', nestedOpen: '‚', nestedClose: '‘' },
	english: { open: '“', close: '”', nestedOpen: '‘', nestedClose: '’' }
};

/**
 * Маркер «слева был защищённый фрагмент» (\uE000N\uE001).
 * Два символа — обычный prevReal возвращает только один code point,
 * поэтому коллизия с пользовательским текстом невозможна.
 */
const PROTECTED = '\uE002\uE002';

/** Проверяет, что \uE001 на позиции `at` закрывает плейсхолдер \uE000N. */
function isPlaceholderEnd(chars: string[], at: number): boolean {
	if (chars[at] !== '\uE001') return false;
	let k = at - 1;
	if (!/[0-9]/.test(chars[k] ?? '')) return false;
	while (k >= 0 && /[0-9]/.test(chars[k])) k--;
	return chars[k] === '\uE000';
}

/** Ближайший «реальный» символ слева (пропуская сентинелы). */
function prevReal(chars: string[], from: number): string {
	for (let j = from; j >= 0; j--) {
		const c = chars[j];
		if (c === SENTINEL) continue;
		if (isPlaceholderEnd(chars, j)) return PROTECTED;
		return c;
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

export const convertQuotes: Transform = (text, ctx) => {
	let count = 0;
	let depth = 0;
	const glyphs = QUOTE_GLYPHS[ctx.settings.quoteStyle] ?? QUOTE_GLYPHS.guillemets;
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
			//   2. prev = « — открывающая (сразу после внешней
			//      начинается вложенная).
			//   3. prev = пробел/скобка/защищённый фрагмент,
			//      next = не закрывающий — классика «текст "цитата"».
			//      Для защищённого фрагмента next обязателен: кавычка
			//      сразу после ссылки/кода в конце строки закрывает пару.
			//   4. depth = 1, prev = content, next = content —
			//      пользователь начинает вложенные сразу после content
			//      внутри «».
			//   5. иначе — закрывающая.
			let isOpening: boolean;
			if (depth === 0) {
				isOpening = true;
			} else if (prev === '«') {
				isOpening = true;
			} else if (
				(prev === PROTECTED || /[\s([{]/.test(prev)) &&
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
				out.push(depth === 0 ? glyphs.open : glyphs.nestedOpen);
				depth++;
			} else {
				depth = Math.max(0, depth - 1);
				out.push(depth === 0 ? glyphs.close : glyphs.nestedClose);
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
