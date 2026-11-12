import type { Transform } from '../types';

/**
 * A1: Кавычки с поддержкой вложенности.
 *
 *   "привет"                   → «привет»
 *   "он сказал "привет""        → «он сказал „привет“»
 *   «уже готово»                → «уже готово»      (не трогаем)
 *   „вложенные“                 → „вложенные“       (не трогаем)
 *
 * Ключевые решения (по мотивам typograph-ob, но с исправлениями):
 *
 *   • Направление ASCII-кавычки (`"`) определяем ТОЛЬКО по контексту
 *     (prev/next), а не по самому символу. Так повторное применение
 *     идемпотентно: если кавычка уже «ёлочка», она не «перещёлкивается».
 *
 *   • Сброс вложенности на пустой строке (\n\n) — незакрытая кавычка
 *     в одном абзаце не ломает все последующие.
 *
 *   • Уровни:
 *       depth 0 → «…»
 *       depth 1 → „…“  (стандарт русской типографики)
 *
 *   • Уже типографские «» „“ ” — только учитываются в depth,
 *     не заменяются. Это защищает готовый текст и позволяет
 *     вкладывать ASCII-кавычки внутрь уже типографских.
 */
export const convertQuotes: Transform = (text) => {
	let count = 0;
	let depth = 0;
	const chars = [...text];
	const out: string[] = [];

	for (let i = 0; i < chars.length; i++) {
		const c = chars[i];

		if (c === '«' || c === '„') { depth++; out.push(c); }
		else if (c === '»' || c === '“' || c === '”') {
			depth = Math.max(0, depth - 1);
			out.push(c);
		}
		else if (c === '"') {
			const prev = i > 0 ? chars[i - 1] : '';
			const next = i < chars.length - 1 ? chars[i + 1] : '';
			// Открывающая: начало, пробел/скобка/тире, ИЛИ конец защищённого токена (\uE001)
			const isOpening = (
				i === 0 ||
				/[\s(\[…–-]/.test(prev) ||
				prev === '\uE001'
			) && !/[\s.,;:!?…)\]»""]/.test(next);
			if (isOpening) {
				out.push(depth === 0 ? '«' : '„');
				depth++;
			} else {
				depth = Math.max(0, depth - 1);
				out.push(depth === 0 ? '»' : '“');
			}
			count++;
		}
		else {
			out.push(c);
		}

		if (c === '\n' && chars[i + 1] === '\n') depth = 0;
	}

	return { text: out.join(''), count };
};
