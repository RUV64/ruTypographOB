import type { Hypher } from '../vendor/hypher';
import type { RushyfenSettings, StatEntry, YoDictionary } from '../types';
import { protect } from '../protect';
import { combineProtectedLines } from '../transforms/custom-legacy';
import { toUnicode, fromUnicode } from '../format';
import { applyPipeline } from '../transforms';
import { getEffectiveSettingsForMode, type TypographyMode } from './settings';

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
	const { masked, restore } = protect(
		text,
		combineProtectedLines(ctx.settings.customReplacements || '', ctx.settings.protectedPhrasesText || '')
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
	return { text: restore(normalized), stats };
}
