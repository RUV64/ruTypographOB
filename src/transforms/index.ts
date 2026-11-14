import type {
	StatEntry, Transform, TransformContext, TransformToggleKey
} from '../types';
import {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertFractions, convertApostrophe,
	convertSymbolsMisc, removeBOM, convertRomanNumerals,
	removeWordRepeats, forceSpacesAfterPunct, normalizeNbsp
} from './symbols';
import {
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	joinMillionsNbsp, convertPhones, joinNumberAnyWord, sentenceEndNbsp
} from './numbers';
import { addSoftHyphens } from './hyphens';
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

export {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertFractions, convertApostrophe,
	convertSymbolsMisc, removeBOM, convertRomanNumerals,
	removeWordRepeats, forceSpacesAfterPunct, normalizeNbsp,
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	joinMillionsNbsp, convertPhones, joinNumberAnyWord, sentenceEndNbsp,
	addSoftHyphens,
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses, joinShortWords,
	convertDialogueDashes, extendDashes, convertQuotes, cleanupSpaces,
	extendedNbsp, applyYo, applyCustomReplacements
};

export interface PipelineEntry {
	name: string;
	enabledKey?: TransformToggleKey;
	alwaysOn?: boolean;
	transform: Transform;
}

export const PIPELINE: ReadonlyArray<PipelineEntry> = [
	{ name: 'BOM',                    alwaysOn: true,                          transform: removeBOM },
	{ name: 'Нормализация NBSP',      enabledKey: 'enableNormalizeNbsp',      transform: normalizeNbsp },

	// Символы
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

	// Числа и валюта
	{ name: 'Формат чисел',           enabledKey: 'enableNumberFormatting',   transform: formatNumbers },
	{ name: 'Валюта',                 enabledKey: 'enableCurrency',           transform: convertCurrency },
	{ name: 'Порядковые',             enabledKey: 'enableOrdinals',           transform: fixOrdinals },
	{ name: 'ISO-даты',               enabledKey: 'enableIsoDates',           transform: convertIsoDates },
	{ name: 'Телефоны',               enabledKey: 'enablePhones',             transform: convertPhones },
	{ name: 'Млн/млрд',               enabledKey: 'enableMillionsNbsp',       transform: joinMillionsNbsp },

	// Тире
	{ name: 'Расширенные тире',       enabledKey: 'enableExtendedDashes',     transform: extendDashes },

	// Переносы
	{ name: 'Мягкие переносы',        enabledKey: 'enableSoftHyphens',        transform: addSoftHyphens },

	// Склейки
	{ name: 'Служебные слова',        enabledKey: 'enableFunctionWords',      transform: joinFunctionWords },
    { name: 'Короткие слова',         enabledKey: 'enableShortWordsJoin',     transform: joinShortWords },
	{ name: 'Частицы',                enabledKey: 'enableParticles',          transform: joinParticles },
	{ name: 'Адресные части',         enabledKey: 'enableAddressParts',       transform: joinAddressParts },
	{ name: 'Ссылки',                 enabledKey: 'enableReferences',         transform: joinReferences },
	{ name: 'Единицы',                enabledKey: 'enableUnits',              transform: joinUnits },
	{ name: 'Числа и слова',          enabledKey: 'enableNumberWords',        transform: joinNumberWords },
	{ name: 'Скобки',                 enabledKey: 'enableParentheses',        transform: joinParentheses },
	{ name: 'NBSP после числа',       enabledKey: 'enableNumberAnyWord',      transform: joinNumberAnyWord },

	// NBSP
	{ name: 'Инициалы, §, P.S.',      enabledKey: 'enableExtendedNbsp',       transform: extendedNbsp },
	{ name: 'NBSP в конце фразы',     enabledKey: 'enableSentenceEndNbsp',    transform: sentenceEndNbsp },

	// Диалоговые тире, кавычки
	{ name: 'Диалоговые тире',        enabledKey: 'enableDialogueDashes',     transform: convertDialogueDashes },
	{ name: 'Кавычки',                enabledKey: 'enableQuotes',             transform: convertQuotes },

	// Ёфикатор
	{ name: 'Ёфикатор',               enabledKey: 'enableYo',                 transform: applyYo },

	// Пробелы
	{ name: 'Лишние пробелы',         enabledKey: 'enableSpaceCleanup',       transform: cleanupSpaces },

	// Замены
	{ name: 'Пользовательские замены', enabledKey: 'enableCustomReplacements', transform: applyCustomReplacements }
];

export function applyPipeline(
	text: string,
	ctx: TransformContext
): { text: string; stats: StatEntry[] } {
	const stats: StatEntry[] = [];
	let current = text;
	for (const entry of PIPELINE) {
		if (!entry.alwaysOn && entry.enabledKey && !ctx.settings[entry.enabledKey]) continue;
		const result = entry.transform(current, ctx);
		if (result.count > 0) stats.push({ name: entry.name, count: result.count });
		current = result.text;
	}
	return { text: current, stats };
}
