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
import { applyCustomReplacements } from './custom';

// Реэкспорт для удобства тестов и внешнего использования.
export {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols, convertCopyright,
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	addSoftHyphens,
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses,
	convertDialogueDashes, extendDashes,
	convertQuotes,
	cleanupSpaces,
	applyCustomReplacements
};

export interface PipelineEntry {
	name: string;
	enabledKey: TransformToggleKey;
	transform: Transform;
}

/**
 * Пайплайн трансформаций. Порядок семантически важен:
 *
 *   1. Символьные (многоточие, пунктуация, стрелки, math, копирайт) —
 *      меняют сами символы, не мешают последующим правилам.
 *   2. Числа и валюта (формат, валюта, порядковые, ISO-даты) — работают
 *      с цифрами до того, как join*-правила начнут приклеивать слова.
 *   3. Расширенные тире — `80-90-е` до `addSoftHyphens`.
 *   4. Мягкие переносы — вставляют SHY внутрь слов; SHY не входит
 *      в [а-яё], поэтому join*-правила слово «не видят».
 *   5. join* (служебные, частицы, адреса, ссылки, единицы, числа, скобки).
 *   6. Диалоговые тире (префикс строки).
 *   7. Кавычки (вложенные) — после всех правил, чтобы не исказить контекст.
 *   8. cleanupSpaces — финальная косметика: лишние пробелы, пробелы
 *      вокруг «ёлочек», двойные пробелы.
 *   9. Пользовательские замены — самый последний, пользователь видит
 *      финальный результат и может переопределить.
 *
 * Добавление нового правила = одна строка здесь + функция в transforms/.
 */
export const PIPELINE: ReadonlyArray<PipelineEntry> = [
	// 1. Символы
	{ name: 'Многоточие',             enabledKey: 'enableEllipsis',           transform: convertEllipsis },
	{ name: 'Пунктуация',             enabledKey: 'enablePunctuation',        transform: fixPunctuation },
	{ name: 'Стрелки',                enabledKey: 'enableArrows',             transform: convertArrows },
	{ name: 'Матем. символы',         enabledKey: 'enableMathSymbols',        transform: convertMathSymbols },
	{ name: 'Копирайт',               enabledKey: 'enableCopyright',          transform: convertCopyright },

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

	// 6. Тире (диалоговые)
	{ name: 'Диалоговые тире',        enabledKey: 'enableDialogueDashes',     transform: convertDialogueDashes },

	// 7. Кавычки
	{ name: 'Кавычки',                enabledKey: 'enableQuotes',             transform: convertQuotes },

	// 8. Пробелы (финальная косметика)
	{ name: 'Лишние пробелы',         enabledKey: 'enableSpaceCleanup',       transform: cleanupSpaces },

	// 9. Пользовательские замены
	{ name: 'Пользовательские замены', enabledKey: 'enableCustomReplacements', transform: applyCustomReplacements }
];

/**
 * Прогоняет текст через все включённые трансформации.
 * Возвращает итоговый текст и статистику по сработавшим правилам.
 */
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
