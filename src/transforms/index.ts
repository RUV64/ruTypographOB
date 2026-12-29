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
 * Максимум проходов пайплайна до неподвижной точки.
 *
 * Пайплайн обязан быть идемпотентным: повторный прогон не должен менять текст.
 * Одно правило может создать ситуацию, которую исправляет только более раннее
 * правило. Пример: «Лишние пробелы» убирают пробел и склеивают «: :» → «::»,
 * а дубли знаков схлопывает «Пунктуация», стоящая раньше в PIPELINE. Поэтому
 * проходы повторяются, пока текст меняется.
 *
 * Цена: если хоть одно правило что-то заменило, нужен второй проход, который
 * обычно уже ничего не меняет (он и служит проверкой неподвижной точки).
 * Это удорожает пайплайн примерно вдвое — осознанный размен ради гарантии
 * идемпотентности (см. tests/property-pipeline.test.ts, tests/conformance.test.ts).
 */
const MAX_PIPELINE_PASSES = 4;

/** Один проход по PIPELINE: включённые правила по порядку. */
function runPass(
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

/**
 * Прогоняет текст через все включённые трансформации до неподвижной точки.
 *
 * Логика:
 *   1. Выполнить проход по PIPELINE (см. runPass).
 *   2. Если текст изменился — повторить, чтобы правила, создавшие новую
 *      ситуацию для более ранних правил, были доведены до согласованного
 *      результата (не более MAX_PIPELINE_PASSES проходов).
 *   3. Статистика суммируется по имени правила за все проходы.
 *
 * Возвращает финальный текст и массив { name, count } для модалки.
 */
export function applyPipeline(
	text: string,
	ctx: TransformContext
): { text: string; stats: StatEntry[] } {
	const totals = new Map<string, StatEntry>();
	const seen = new Set<string>();
	let current = text;

	for (let pass = 0; pass < MAX_PIPELINE_PASSES; pass++) {
		seen.add(current);
		const result = runPass(current, ctx);
		for (const entry of result.stats) {
			const total = totals.get(entry.name);
			if (total) total.count += entry.count;
			else totals.set(entry.name, { ...entry });
		}
		if (result.text === current) break;
		current = result.text;
		// Цикл A → B → A: неподвижной точки нет, дальше крутиться бессмысленно.
		if (seen.has(current)) break;
	}

	return { text: current, stats: [...totals.values()] };
}
