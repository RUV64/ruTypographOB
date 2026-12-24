import type { Hypher } from '../vendor/hypher';
import type { RushyfenSettings, StatEntry, YoDictionary } from '../types';
import { protect } from '../protect';
import { combineProtectedLines } from '../transforms/custom-legacy';
import { toUnicode, fromUnicode } from '../format';
import { applyPipeline } from '../transforms';
import { STRUCTURAL_RULES } from '../rules/registry';
import { getEffectiveSettingsForMode, type TypographyMode } from './settings';
import { resolveLocale, DEFAULT_LOCALE } from './locale';
import { transformHtml, transformYaml } from './formats';

export interface ProcessingContext {
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: YoDictionary;
	/** Сообщить об ошибке правила (локаль отображает вызывающий код). */
	onError?: (detail: string) => void;
}

export interface ProcessingOptions {
	mode?: TypographyMode;
	skipHyphens?: boolean;
	/**
	 * Не выполнять структурные правила (хвостовые пробелы, пустые строки,
	 * финальный перевод строки и т.п.). Нужно при обработке фрагментов —
	 * live-строки и выделения: эти правила работают с целым документом и на
	 * отдельной строке ломают результат (снимают концевой пробел, добавляют
	 * перевод строки).
	 */
	skipStructural?: boolean;
	/** Пропустить указанные правила (интерактивное превью). */
	disabledRuleIds?: ReadonlySet<string>;
	/**
	 * Явная локаль типографики. Неизвестная — ошибка (без тихого фолбэка).
	 * Сейчас поддерживается только `ru`.
	 */
	locale?: string;
	/**
	 * Дополнительные диапазоны защиты: пары [start, end) в КОД-ПОИНТАХ
	 * исходного текста. Для шаблонов (${…}, ICU, Django/Handlebars).
	 * Диапазоны по возрастанию, непересекающиеся; неверный — ошибка.
	 */
	protect?: ReadonlyArray<readonly [number, number]>;
	/**
	 * Формат входа: `text` (по умолчанию), `html` (только текстовые узлы),
	 * `yaml` (только значения ключей `yamlKeys`). Правила применяются к «прозе»,
	 * разметка возвращается байт-в-байт.
	 */
	format?: 'text' | 'html' | 'yaml';
	/** Ключи YAML, значения которых обрабатываются (для `format: 'yaml'`). */
	yamlKeys?: readonly string[];
}

/**
 * Ядро одного фрагмента текста:
 * protect → normalize → transforms → denormalize → restore (+ структурные).
 *
 * - mode: hyphens-only / full / typography-only (приоритет над skipHyphens)
 * - skipHyphens: отключить мягкие переносы, сохранив остальные настройки
 */
function runCore(
	text: string,
	ctx: ProcessingContext,
	options: ProcessingOptions
): { text: string; stats: StatEntry[] } {
	const { masked, restore } = protect(
		text,
		combineProtectedLines(ctx.settings.customReplacements || '', ctx.settings.protectedPhrasesText || ''),
		true,
		options.protect
	);
	let normalized = toUnicode(masked);

	let effectiveSettings = ctx.settings;
	if (options.mode) {
		effectiveSettings = getEffectiveSettingsForMode(ctx.settings, options.mode);
	} else if (options.skipHyphens) {
		effectiveSettings = { ...ctx.settings, enableSoftHyphens: false };
	}

	const { text: transformed, stats } = applyPipeline(normalized, {
		settings: effectiveSettings,
		hypher: ctx.hypher,
		yoDictionary: ctx.yoDictionary,
		onError: ctx.onError,
		disabledRuleIds: options.disabledRuleIds
	});

	normalized = fromUnicode(transformed, ctx.settings.useUnicodeEntities);
	let result = restore(normalized);
	let allStats = stats;

	// Структурные правила (релиз 3.0): отдельный проход; каждое включается своим
	// тумблером. В режиме «только переносы» и при обработке фрагментов
	// (skipStructural) не выполняются.
	if (!options.skipStructural && options.mode !== 'hyphens-only') {
		for (const rule of STRUCTURAL_RULES) {
			if (rule.enabledKey && !ctx.settings[rule.enabledKey]) continue;
			const r = rule.transform(result, {
				settings: ctx.settings,
				hypher: ctx.hypher,
				yoDictionary: ctx.yoDictionary,
				onError: ctx.onError
			});
			if (r.count > 0) {
				result = r.text;
				allStats = [...allStats, { name: rule.name, count: r.count }];
			}
		}
	}

	return { text: result, stats: allStats };
}

/** Складывает статистику по правилам из нескольких фрагментов (форматы html/yaml). */
function mergeStats(results: Array<{ stats: StatEntry[] }>): StatEntry[] {
	const byName = new Map<string, StatEntry>();
	for (const r of results) {
		for (const s of r.stats) {
			const current = byName.get(s.name);
			if (current) current.count += s.count;
			else byName.set(s.name, { ...s });
		}
	}
	return [...byName.values()];
}

/**
 * Единая точка выполнения типографского пайплайна.
 *
 * `format: 'text'` (по умолчанию) обрабатывает строку целиком. `html` и `yaml`
 * применяют те же правила к «прозе» (текстовым узлам / значениям ключей),
 * оставляя разметку нетронутой.
 */
export function processTypographText(
	text: string,
	ctx: ProcessingContext,
	options: ProcessingOptions = {}
): { text: string; stats: StatEntry[] } {
	// Явная локаль: неизвестная — ошибка (без тихого фолбэка на дефолтную).
	resolveLocale(options.locale ?? DEFAULT_LOCALE);

	const format = options.format ?? 'text';

	if (format === 'html') {
		const parts: Array<{ text: string; stats: StatEntry[] }> = [];
		const result = transformHtml(text, (segment) => {
			const r = runCore(segment, ctx, options);
			parts.push(r);
			return r.text;
		});
		return { text: result, stats: mergeStats(parts) };
	}

	if (format === 'yaml') {
		const parts: Array<{ text: string; stats: StatEntry[] }> = [];
		const result = transformYaml(text, options.yamlKeys ?? [], (segment) => {
			const r = runCore(segment, ctx, options);
			parts.push(r);
			return r.text;
		});
		return { text: result, stats: mergeStats(parts) };
	}

	return runCore(text, ctx, options);
}
