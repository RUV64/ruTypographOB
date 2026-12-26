/**
 * Лишние пробелы.
 *
 * ВАЖНО (сохранение Markdown-структуры):
 *   • NBSP (\u00A0) не входит в [ \t] — все NBSP не трогаются;
 *   • двойные пробелы схлопываются ТОЛЬКО между не-пробельными
 *     символами (границы — непробельные символы слева и справа), чтобы не ломать:
 *       – концевые 2+ пробела — это Markdown hard break (`<br>`);
 *       – ведущие 2 пробела — отступ/продолжение списка;
 *       – несколько пустых строк — разделители абзацев;
 *   • отступы в начале строк не трогаются.
 */
import type { Transform } from '../types';
import { NBSP } from '../constants';

export const cleanupSpaces: Transform = (text) => {
	let count = 0;

	// Пробел(ы) перед пунктуацией: «слово .» → «слово.»
	// И перед знаками процента/промилле: «50 %» → «50%». Только обычные
	// пробелы: NBSP, поставленный правилом «Единицы» (50␣%), сохраняется.
	text = text.replace(/[ \t]+([.,;:!?…)\]%‰‱])/g, (_: string, p: string) => { count++; return p; });

	// Пробел(ы) после открывающей скобки/кавычки: «( слово» → «(слово»
	text = text.replace(/([([{«„])[ \t]+/g, (_: string, p: string) => { count++; return p; });

	// Пробел(ы) перед закрывающей кавычкой: «текст »» → «текст»»
	text = text.replace(/[ \t]+([»“”])/g, (_: string, p: string) => { count++; return p; });

	// Двойные пробелы — ТОЛЬКО между словами.
	// `[^\s]` — перед пробелом не-пробельный символ (без lookbehind: он
	// не поддерживается на iOS < 16.4); `(?=\S)` — после пробелов не-пробельный.
	// «a  b» → «a b», но «a  \n» (hard break) и «  a» (отступ) сохраняются.
	text = text.replace(/([^\s]) {2,}(?=\S)/g, (_, prev: string) => { count++; return prev + ' '; });

	return { text, count };
};

const NBSP_ALL = /\u00A0/g;

/**
 * Форма неразрывных пробелов (политика, §2): приводит все NBSP к выбранному
 * символу — NBSP (U+00A0), узкому NNBSP (U+202F) или обычному пробелу.
 * По умолчанию (NBSP) — no-op. Идёт последним, поэтому переводит и NBSP,
 * расставленные другими правилами.
 */
export const applyNbspStyle: Transform = (text, ctx) => {
	const target =
		ctx.settings.nbspSymbol === 'narrow' ? '\u202F'
		: ctx.settings.nbspSymbol === 'space' ? ' '
		: NBSP;
	if (target === NBSP) return { text, count: 0 };
	const count = (text.match(NBSP_ALL) ?? []).length;
	return { text: text.replace(NBSP_ALL, target), count };
};
