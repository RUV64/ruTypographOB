import type {
	StatEntry,
	Transform,
	TransformContext,
	TransformToggleKey
} from '../types';
import { convertEllipsis, convertArrows, convertMathSymbols, convertCopyright } from './symbols';
import { addSoftHyphens } from './hyphens';
import {
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses
} from './joins';
import { convertQuotes, convertDialogueDashes } from './quotes';
import { applyCustomReplacements } from './custom';

// Реэкспорт для удобства тестов и внешнего использования.
export {
	convertEllipsis, convertArrows, convertMathSymbols, convertCopyright,
	addSoftHyphens,
	joinFunctionWords, joinParticles, joinAddressParts, joinReferences,
	joinUnits, joinNumberWords, joinParentheses,
	convertQuotes, convertDialogueDashes,
	applyCustomReplacements
};

export interface PipelineEntry {
	name: string;
	enabledKey: TransformToggleKey;
	transform: Transform;
}

/**
 * Пайплайн трансформаций. Порядок семантически важен:
 *   • Символьные замены (многоточие, стрелки, math, копирайт) — до всех,
 *     они меняют сами символы и не должны мешать последующим правилам.
 *   • Мягкие переносы до join*: SHY не входит в [а-яё], поэтому
 *     join*-правила не «увидят» его внутри слова.
 *   • Диалоговые тире до кавычек: сначала префикс строки, потом кавычки.
 *   • Пользовательские замены — в самом конце: пользователь может
 *     переопределить результат встроенных правил.
 *
 * Добавление нового правила = одна строка в этом массиве + новая функция
 * в соответствующем модуле transforms/.
 */
export const PIPELINE: ReadonlyArray<PipelineEntry> = [
	{ name: 'Многоточие',             enabledKey: 'enableEllipsis',           transform: convertEllipsis },
	{ name: 'Стрелки',                enabledKey: 'enableArrows',             transform: convertArrows },
	{ name: 'Матем. символы',         enabledKey: 'enableMathSymbols',        transform: convertMathSymbols },
	{ name: 'Копирайт',               enabledKey: 'enableCopyright',          transform: convertCopyright },
	{ name: 'Мягкие переносы',        enabledKey: 'enableSoftHyphens',        transform: addSoftHyphens },
	{ name: 'Служебные слова',        enabledKey: 'enableFunctionWords',      transform: joinFunctionWords },
	{ name: 'Частицы',                enabledKey: 'enableParticles',          transform: joinParticles },
	{ name: 'Адресные части',         enabledKey: 'enableAddressParts',       transform: joinAddressParts },
	{ name: 'Ссылки (№, §, стр.)',    enabledKey: 'enableReferences',         transform: joinReferences },
	{ name: 'Единицы измерения',      enabledKey: 'enableUnits',              transform: joinUnits },
	{ name: 'Числа и слова',          enabledKey: 'enableNumberWords',        transform: joinNumberWords },
	{ name: 'Скобки',                 enabledKey: 'enableParentheses',        transform: joinParentheses },
	{ name: 'Диалоговые тире',        enabledKey: 'enableDialogueDashes',     transform: convertDialogueDashes },
	{ name: 'Кавычки',                enabledKey: 'enableQuotes',             transform: convertQuotes },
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
		// ctx.settings[entry.enabledKey] гарантированно boolean — см. типы.
		if (!ctx.settings[entry.enabledKey]) continue;
		const result = entry.transform(current, ctx);
		if (result.count > 0) stats.push({ name: entry.name, count: result.count });
		current = result.text;
	}
	return { text: current, stats };
}
