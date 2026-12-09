import type { Hypher } from '../vendor/hypher';
import type { RushyfenSettings, StatEntry, YoDictionary } from '../types';
import { protect } from '../protect';
import { combineProtectedLines } from '../transforms/custom-legacy';
import { toUnicode, fromUnicode } from '../format';
import { applyPipeline } from '../transforms';
import { STRUCTURAL_RULES } from '../rules/registry';
import { getEffectiveSettingsForMode, type TypographyMode } from './settings';
import { resolveLocale, DEFAULT_LOCALE } from './locale';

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
}

/**
 * Единая точка выполнения типографского пайплайна:
 * protect → normalize → transforms → denormalize → restore.
 *
 * - mode: hyphens-only / full / typography-only (приоритет над skipHyphens)
 * - skipHyphens: отключить мягкие переносы, сохранив остальные настройки
 */
export function processTypographText(
	text: string,
	ctx: ProcessingContext,
	options: ProcessingOptions = {}
): { text: string; stats: StatEntry[] } {
	// Явная локаль: неизвестная — ошибка (без тихого фолбэка на дефолтную).
	resolveLocale(options.locale ?? DEFAULT_LOCALE);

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
	// тумблером. В режиме «только переносы» не выполняются.
	if (options.mode !== 'hyphens-only') {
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
