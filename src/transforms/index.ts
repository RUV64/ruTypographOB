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
 * Порядок в PIPELINE КРИТИЧЕН:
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

import {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertApostrophe,
	convertSymbolsMisc, removeBOM, convertRomanNumerals,
	removeWordRepeats, forceSpacesAfterPunct, normalizeNbsp
} from './symbols';

// convertFractions — из ./fractions (полный набор 17 дробей).
import { convertFractions } from './fractions';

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
	extendedNbsp, applyYo, applyCustomReplacements
};

/**
 * Запись пайплайна.
 *   • name — человекочитаемое имя (для статистики в превью-модалке);
 *   • enabledKey — ключ настройки (undefined = alwaysOn);
 *   • alwaysOn — выполнять всегда, игнорируя настройки (BOM);
 *   • transform — сама функция.
 */
export interface PipelineEntry {
	name: string;
	enabledKey?: TransformToggleKey;
	alwaysOn?: boolean;
	transform: Transform;
}

/**
 * Пайплайн. Порядок критичен — см. комментарий в шапке файла.
 */
export const PIPELINE: ReadonlyArray<PipelineEntry> = [
	// ─── 1. Служебные alwaysOn ──────────────────────────────────────
	{ name: 'BOM',                    alwaysOn: true,                          transform: removeBOM },
	{ name: 'Нормализация NBSP',      enabledKey: 'enableNormalizeNbsp',      transform: normalizeNbsp },

	// ─── 2. Символы ────────────────────────────────────────────────
	{ name: 'Многоточие',             enabledKey: 'enableEllipsis',           transform: convertEllipsis },
	{ name: 'Пунктуация',             enabledKey: 'enablePunctuation',        transform: fixPunctuation },
	{ name: 'Стрелки',                enabledKey: 'enableArrows',             transform: convertArrows },
	{ name: 'Матем. символы',         enabledKey: 'enableMathSymbols',        transform: convertMathSymbols },
	{ name: 'Копирайт',               enabledKey: 'enableCopyright',          transform: convertCopyright },
	{ name: 'Дроби',                  enabledKey: 'enableFractions',          transform: convertFractions },
	{ name: 'Апостроф',               enabledKey: 'enableApostrophe',         transform: convertApostrophe },
	{ name: 'Спецсимволы',            enabledKey: 'enableSymbolsMisc',        transform: convertSymbolsMisc },
	{ name: 'Римские цифры',          enabledKey: 'enableRomanNumerals',      transform: convertRomanNumerals },
	{ name: 'Повторы слов',           enabledKey: 'enableWordRepeats',        transform: removeWordRepeats },
	{ name: 'Пробелы после знаков',   enabledKey: 'enableForceSpaces',        transform: forceSpacesAfterPunct },

	// ─── 3. Числа и валюта ────────────────────────────────────────
	{ name: 'Формат чисел',           enabledKey: 'enableNumberFormatting',   transform: formatNumbers },
	{ name: 'Валюта',                 enabledKey: 'enableCurrency',           transform: convertCurrency },
	{ name: 'Порядковые',             enabledKey: 'enableOrdinals',           transform: fixOrdinals },
	{ name: 'ISO-даты',               enabledKey: 'enableIsoDates',           transform: convertIsoDates },
	{ name: 'Телефоны',               enabledKey: 'enablePhones',             transform: convertPhones },
	{ name: 'Млн/млрд',               enabledKey: 'enableMillionsNbsp',       transform: joinMillionsNbsp },

	// ─── 4. Тире (расширенные) ───────────────────────────────────
	{ name: 'Расширенные тире',       enabledKey: 'enableExtendedDashes',     transform: extendDashes },

	// ─── 5. Переносы ─────────────────────────────────────────────
	{ name: 'Мягкие переносы',        enabledKey: 'enableSoftHyphens',        transform: addSoftHyphens },

	// ─── 6. Склейки ──────────────────────────────────────────────
	{ name: 'Служебные слова',        enabledKey: 'enableFunctionWords',      transform: joinFunctionWords },
	{ name: 'Короткие слова',         enabledKey: 'enableShortWordsJoin',     transform: joinShortWords },
	{ name: 'Частицы',                enabledKey: 'enableParticles',          transform: joinParticles },
	{ name: 'Адресные части',         enabledKey: 'enableAddressParts',       transform: joinAddressParts },
	{ name: 'Ссылки',                 enabledKey: 'enableReferences',         transform: joinReferences },
	{ name: 'Единицы',                enabledKey: 'enableUnits',              transform: joinUnits },
	{ name: 'Числа и слова',          enabledKey: 'enableNumberWords',        transform: joinNumberWords },
	{ name: 'Скобки',                 enabledKey: 'enableParentheses',        transform: joinParentheses },
	{ name: 'NBSP после числа',       enabledKey: 'enableNumberAnyWord',      transform: joinNumberAnyWord },

	// ─── 7. Расширенные NBSP ─────────────────────────────────────
	{ name: 'Инициалы, §, P.S.',      enabledKey: 'enableExtendedNbsp',       transform: extendedNbsp },
	{ name: 'NBSP в конце фразы',     enabledKey: 'enableSentenceEndNbsp',    transform: sentenceEndNbsp },

	// ─── 8. Тире и кавычки ────────────────────────────────────────
	{ name: 'Диалоговые тире',        enabledKey: 'enableDialogueDashes',     transform: convertDialogueDashes },
	{ name: 'Кавычки',                enabledKey: 'enableQuotes',             transform: convertQuotes },

	// ─── 9. Ёфикатор ─────────────────────────────────────────────
	{ name: 'Ёфикатор',               enabledKey: 'enableYo',                 transform: applyYo },

	// ─── 10. Пробелы ─────────────────────────────────────────────
	{ name: 'Лишние пробелы',         enabledKey: 'enableSpaceCleanup',       transform: cleanupSpaces },

	// ─── 11. Пользовательские замены ─────────────────────────────
	{ name: 'Пользовательские замены', enabledKey: 'enableCustomReplacements', transform: applyCustomReplacements },

	// ─── 12. Заголовки без переносов (alwaysOn + проверка в transform) ──
	{ name: 'Заголовки без переносов', alwaysOn: true, transform: stripHeadingSoftHyphens }
];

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
		if (!entry.alwaysOn && entry.enabledKey && !ctx.settings[entry.enabledKey]) continue;
		const result = entry.transform(current, ctx);
		if (result.count > 0) stats.push({ name: entry.name, count: result.count });
		current = result.text;
	}
	return { text: current, stats };
}
