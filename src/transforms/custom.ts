/**
 * Пользовательские замены (RFC 0001, Фаза 2c).
 *
 * Источники (по приоритету):
 *   1. `customRulesText` — новый простой формат:
 *        # комментарий
 *        текст -> замена
 *        ~регулярка/флаги -> замена
 *   2. `customReplacements` — устаревший формат (v1), если новый пуст.
 *
 * Защита фраз (`protectedPhrasesText`) обрабатывается в protect.ts,
 * ё-слова (`yoWordsText`) — в transforms/yo.ts.
 *
 * Модуль не импортирует `obsidian`: об ошибке сообщаем через ctx.onError.
 */
import type { Transform, TransformContext } from '../types';
import { escapeRegex } from '../utils/regex';
import { parseRulesText, parseLegacyReplacements, type ParsedRule } from './custom-legacy';

/** Правила: новый формат, иначе — устаревший (для совместимости). */
function collectRules(ctx: TransformContext): ParsedRule[] {
	const modern = (ctx.settings.customRulesText || '').trim();
	if (modern) return parseRulesText(modern);
	return parseLegacyReplacements(ctx.settings.customReplacements || '');
}

function compile(rule: ParsedRule, ctx: TransformContext): RegExp | null {
	try {
		return rule.kind === 'regex'
			? new RegExp(rule.source, rule.flags || 'g')
			: new RegExp(escapeRegex(rule.source), 'g');
	} catch {
		ctx.onError?.(rule.kind === 'regex' ? `/${rule.source}/${rule.flags}` : rule.source);
		return null;
	}
}

export const applyCustomReplacements: Transform = (text, ctx) => {
	let count = 0;
	for (const rule of collectRules(ctx)) {
		const regex = compile(rule, ctx);
		if (!regex) continue;
		// Точный подсчёт замен: колбэк вызывается на каждое совпадение.
		text = text.replace(regex, () => { count++; return rule.replacement; });
	}
	return { text, count };
};
