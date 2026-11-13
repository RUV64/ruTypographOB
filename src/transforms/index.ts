import type {
	StatEntry,
	Transform,
	TransformContext,
	TransformToggleKey
} from '../types';
import {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols, convertCopyright
} from './symbols';
import {
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates
} from './numbers';
import { addSoftHyphens } from './hyphens';
import {
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses
} from './joins';
import { convertDialogueDashes, extendDashes } from './dashes';
import { convertQuotes } from './quotes';
import { cleanupSpaces } from './spaces';
import { extendedNbsp } from './extended-nbsp';
import { applyYo } from './yo';
import { applyCustomReplacements } from './custom';
import { convertFractions } from './fractions';

export {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols, convertCopyright,
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	addSoftHyphens,
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses,
	convertDialogueDashes, extendDashes,
	convertQuotes,convertFractions,
	cleanupSpaces,
	extendedNbsp,
	applyYo,
	applyCustomReplacements
};

export interface PipelineEntry {
	name: string;
	enabledKey: TransformToggleKey;
	transform: Transform;
}

/**
 * Порядок:
 *   1. Символы (ellipsis, punctuation, arrows, math, copyright).
 *   2. Числа и валюта.
 *   3. Расширенные тире (`80-90-е` до переносов).
 *   4. Мягкие переносы (SHY внутрь слов).
 *   5. join* (служебные, частицы, адреса, ссылки, единицы, числа, скобки).
 *   6. A9: расширенные NBSP (инициалы, §, P.S., см., м², lpi).
 *   7. Диалоговые тире.
 *   8. Кавычки (вложенные).
 *   9. A11: ёфикатор (после всех замен — «е»→«ё» в готовом тексте).
 *  10. Лишние пробелы.
 *  11. Пользовательские замены.
 */
export const PIPELINE: ReadonlyArray<PipelineEntry> = [
	// 1. Символы
	{ name: 'Многоточие',             enabledKey: 'enableEllipsis',           transform: convertEllipsis },
	{ name: 'Пунктуация',             enabledKey: 'enablePunctuation',        transform: fixPunctuation },
	{ name: 'Стрелки',                enabledKey: 'enableArrows',             transform: convertArrows },
	{ name: 'Матем. символы',         enabledKey: 'enableMathSymbols',        transform: convertMathSymbols },
	{ name: 'Копирайт',               enabledKey: 'enableCopyright',          transform: convertCopyright },
    { name: 'Дроби',                  enabledKey: 'enableFractions',          transform: convertFractions },

	// 2. Числа и валюта
	{ name: 'Формат чисел',           enabledKey: 'enableNumberFormatting',   transform: formatNumbers },
	{ name: 'Валюта',                 enabledKey: 'enableCurrency',           transform: convertCurrency },
	{ name: 'Порядковые',             enabledKey: 'enableOrdinals',           transform: fixOrdinals },
	{ name: 'ISO-даты',               enabledKey: 'enableIsoDates',           transform: convertIsoDates },

	// 3. Тире (расширенные)
	{ name: 'Расширенные тире',       enabledKey: 'enableExtendedDashes',     transform: extendDashes },

	// 4. Переносы
	{ name: 'Мягкие переносы',        enabledKey: 'enableSoftHyphens',        transform: addSoftHyphens },

	// 5. Склейки
	{ name: 'Служебные слова',        enabledKey: 'enableFunctionWords',      transform: joinFunctionWords },
	{ name: 'Частицы',                enabledKey: 'enableParticles',          transform: joinParticles },
	{ name: 'Адресные части',         enabledKey: 'enableAddressParts',       transform: joinAddressParts },
	{ name: 'Ссылки (№, §, стр.)',    enabledKey: 'enableReferences',         transform: joinReferences },
	{ name: 'Единицы измерения',      enabledKey: 'enableUnits',              transform: joinUnits },
	{ name: 'Числа и слова',          enabledKey: 'enableNumberWords',        transform: joinNumberWords },
	{ name: 'Скобки',                 enabledKey: 'enableParentheses',        transform: joinParentheses },

	// 6. Расширенные NBSP (A9)
	{ name: 'Инициалы, §, P.S.',      enabledKey: 'enableExtendedNbsp',       transform: extendedNbsp },

	// 7. Диалоговые тире
	{ name: 'Диалоговые тире',        enabledKey: 'enableDialogueDashes',     transform: convertDialogueDashes },

	// 8. Кавычки
	{ name: 'Кавычки',                enabledKey: 'enableQuotes',             transform: convertQuotes },

	// 9. Ёфикатор (A11)
	{ name: 'Ёфикатор',               enabledKey: 'enableYo',                 transform: applyYo },

	// 10. Пробелы (финальная косметика)
	{ name: 'Лишние пробелы',         enabledKey: 'enableSpaceCleanup',       transform: cleanupSpaces },

	// 11. Пользовательские замены
	{ name: 'Пользовательские замены', enabledKey: 'enableCustomReplacements', transform: applyCustomReplacements }
];

export function applyPipeline(
	text: string,
	ctx: TransformContext
): { text: string; stats: StatEntry[] } {
	const stats: StatEntry[] = [];
	let current = text;
	for (const entry of PIPELINE) {
		if (!ctx.settings[entry.enabledKey]) continue;
		const result = entry.transform(current, ctx);
		if (result.count > 0) stats.push({ name: entry.name, count: result.count });
		current = result.text;
	}
	return { text: current, stats };
}
