/**
 * Декларативный пайплайн трансформаций.
 *
 * Идея: вместо 35 if-блоков в applyTypography — массив PIPELINE
 * с записями { name, enabledKey, transform }. applyPipeline проходит
 * по массиву, применяет включённые правила и собирает статистику.
 *
 * Преимущества:
 *   • добавить правило = одна строка в PIPELINE + функция в transforms/;
 *   • легко тестировать: applyPipeline(text, ctx) — чистая функция;
 *   • статистика «какое правило сколько заменило» — бесплатно.
 *
 * Порядок задаётся реестром правил (src/rules/registry.ts) и КРИТИЧЕН:
 * массив RULES = порядок PIPELINE. Менять только с обновлением снапшотов.
 *
 * Исторические заметки о порядке:
 *   1. BOM и нормализация NBSP — первыми, до всего.
 *   2. Символы (ellipsis, punctuation, arrows, ...) — меняют символы.
 *   3. Числа и валюта — работают с цифрами до join*.
 *   4. Расширенные тире — до переносов (иначе «80-90-е» станет
 *      «80-90-е» с SHY внутри чисел).
 *   5. Мягкие переносы — вставляют SHY внутрь слов; SHY не входит
 *      в [а-яё], поэтому последующие join* слово «не видят».
 *   6. join* — склейки через NBSP.
 *   7. Расширенные NBSP — после join* (там уже стоят NBSP).
 *   8. Диалоговые тире, кавычки — префиксы и обёртки.
 *   9. Ёфикатор — после всех замен (готовый текст).
 *  10. cleanupSpaces — финальная косметика.
 *  11. Пользовательские замены — последнее пользовательское правило.
 *  12. Заголовки без переносов — служебный alwaysOn-проход после всех
 *      замен: убирает SHY из заголовков, в том числе из пользовательских.
 */
import type {
	StatEntry, Transform, TransformContext, TransformToggleKey
} from '../types';
import { RULES } from '../rules/registry';

import {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertApostrophe,
	convertSymbolsMisc, removeBOM, convertRomanNumerals,
	removeWordRepeats, forceSpacesAfterPunct, normalizeNbsp
} from './symbols';

// convertFractions — из ./fractions (полный набор 17 дробей).
import { convertFractions } from './fractions';
import { switchKeyboardLayout } from './layout';

import {
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	joinMillionsNbsp, convertPhones, joinNumberAnyWord, sentenceEndNbsp
} from './numbers';

import { addSoftHyphens } from './hyphens';
import { stripHeadingSoftHyphens } from './headings';

import {
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses, joinShortWords
} from './joins';

import { convertDialogueDashes, extendDashes } from './dashes';
import { convertQuotes } from './quotes';
import { cleanupSpaces } from './spaces';
import { extendedNbsp } from './extended-nbsp';
import { applyYo } from './yo';
import { applyCustomReplacements } from './custom';

// ─── Реэкспорт для тестов и внешнего использования ──────────────────
export {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertFractions, convertApostrophe,
	convertSymbolsMisc, removeBOM, convertRomanNumerals,
	removeWordRepeats, forceSpacesAfterPunct, normalizeNbsp,
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	joinMillionsNbsp, convertPhones, joinNumberAnyWord, sentenceEndNbsp,
	addSoftHyphens, stripHeadingSoftHyphens,
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses, joinShortWords,
	convertDialogueDashes, extendDashes, convertQuotes, cleanupSpaces,
	extendedNbsp, applyYo, applyCustomReplacements, switchKeyboardLayout
};

/**
 * Запись пайплайна.
 *   • name — человекочитаемое имя (для статистики в превью-модалке);
 *   • enabledKey — ключ настройки (undefined = alwaysOn);
 *   • alwaysOn — выполнять всегда, игнорируя настройки (BOM);
 *   • transform — сама функция.
 */
export interface PipelineEntry {
	/** Стабильный id правила (из реестра). */
	id: string;
	name: string;
	enabledKey?: TransformToggleKey;
	alwaysOn?: boolean;
	transform: Transform;
}

/**
 * Пайплайн. Порядок критичен — см. комментарий в шапке файла.
 */
export const PIPELINE: ReadonlyArray<PipelineEntry> = RULES.map((rule) => ({
	id: rule.id,
	name: rule.name,
	enabledKey: rule.enabledKey,
	alwaysOn: rule.alwaysOn,
	transform: rule.transform
}));

/**
 * Прогоняет текст через все включённые трансформации.
 *
 * Логика:
 *   1. Для каждой записи PIPELINE:
 *      • alwaysOn → выполнить;
 *      • enabledKey → проверить ctx.settings[enabledKey];
 *      • иначе → выполнить (нет ключа — нечего проверять).
 *   2. Применить transform(current, ctx).
 *   3. Если count > 0 — добавить в статистику.
 *
 * Возвращает финальный текст и массив { name, count } для модалки.
 */
export function applyPipeline(
	text: string,
	ctx: TransformContext
): { text: string; stats: StatEntry[] } {
	const stats: StatEntry[] = [];
	let current = text;
	for (const entry of PIPELINE) {
		// Пропускаем, если:
		//   • не alwaysOn И
		//   • есть enabledKey И
		//   • соответствующая настройка выключена.
		if (ctx.disabledRuleIds?.has(entry.id)) continue;
		if (!entry.alwaysOn && entry.enabledKey && !ctx.settings[entry.enabledKey]) continue;
		const result = entry.transform(current, ctx);
		if (result.count > 0) stats.push({ name: entry.name, count: result.count });
		current = result.text;
	}
	return { text: current, stats };
}
