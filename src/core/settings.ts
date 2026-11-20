import type { RushyfenSettings, TransformToggleKey } from '../types';
import { PIPELINE } from '../transforms';

export type TypographyMode = 'hyphens-only' | 'full' | 'typography-only';

/** Ключи правил, управляемых пайплайном (кроме alwaysOn). */
export const PIPELINE_TOGGLE_KEYS: ReadonlySet<TransformToggleKey> = new Set(
	PIPELINE
		.map(entry => entry.enabledKey)
		.filter((key): key is TransformToggleKey => Boolean(key))
);

/**
 * Возвращает копию настроек для конкретного режима типографирования.
 * Исходный объект не мутируется.
 */
export function getEffectiveSettingsForMode(
	settings: RushyfenSettings,
	mode: TypographyMode
): RushyfenSettings {
	if (mode === 'full') return { ...settings };

	const effective: RushyfenSettings = { ...settings };
	if (mode === 'hyphens-only') {
		for (const key of PIPELINE_TOGGLE_KEYS) {
			effective[key] = false;
		}
		effective.enableSoftHyphens = true;
		return effective;
	}

	// typography-only
	effective.enableSoftHyphens = false;
	return effective;
}
