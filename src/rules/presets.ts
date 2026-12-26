/**
 * Пресеты настроек, производные от реестра правил (RFC 0001, Фаза 4).
 *
 * Логика не изменилась по сравнению с прежней (вычисление из DEFAULT_SETTINGS):
 * набираем все enable-флаги правил + несколько не-правил и применяем
 * одинаковые переопределения. Результат зафиксирован снапшотом
 * tests/rules-presets.test.ts.
 */
import { RULES } from './registry';
import type { RushyfenSettings } from '../types';
import type { PresetId } from './types';

/** Пресеты не трогают эти флаги (отдельные режимы, не типографика). */
const EXCLUDED: ReadonlySet<keyof RushyfenSettings> = new Set([
	'enableLiveMode', 'enableCustomReplacements', 'enablePasteTypograph', 'enableYoContext',
	'enableMinusSign', 'enableNonBreakingHyphen', 'enableHyphenU2010', 'enableFigureDash',
	// Исправление раскладки может испортить английский текст — не включаем
	// его пресетами, только вручную.
	'enableKeyboardLayout'
]);

/** Флаги, которые не являются правилами, но исторически входят в пресеты. */
const EXTRA_KEYS: readonly (keyof RushyfenSettings)[] = ['enableCommaBeforeConj'];

export const PRESET_IDS: readonly PresetId[] = ['strict', 'soft', 'publishing', 'hyphens-only'];

/** Все enable-флаги, которыми управляют пресеты (включая не-правила). */
function presetKeys(): (keyof RushyfenSettings)[] {
	const fromRules = RULES
		.map((rule) => rule.toggleKey ?? rule.enabledKey)
		.filter((key): key is keyof RushyfenSettings => Boolean(key));
	const all = [...new Set([...fromRules, ...EXTRA_KEYS])];
	return all.filter((key) => String(key).startsWith('enable') && !EXCLUDED.has(key));
}

/** Возвращает частичные настройки для пресета (как раньше — вычислением). */
export function getPresetValues(name: string): Partial<RushyfenSettings> {
	const allKeys = presetKeys();
	const setAll = (value: boolean): Partial<RushyfenSettings> =>
		Object.fromEntries(allKeys.map((key) => [key, value]));

	switch (name) {
		case 'hyphens-only':
			// Все правила выключены, работает только enableSoftHyphens.
			return { ...setAll(false), enableSoftHyphens: true };

		case 'strict':
			// Все правила включены, кроме агрессивного ёфикатора.
			return { ...setAll(true), enableYo: false };

		case 'soft':
			// Только безопасные правила.
			return {
				...setAll(false),
				enableSoftHyphens: true, enableFunctionWords: true, enableParticles: true,
				enableUnits: true, enableEllipsis: true, enableQuotes: true,
				enableCopyright: true, enableFractions: true, enableApostrophe: true,
				enableIsoDates: true
			};

		case 'publishing':
			// Типограф-стиль для вёрстки: без переносов, диалоговых тире,
			// ёфикатора и повторов.
			return {
				...setAll(true),
				enableSoftHyphens: false, enableDialogueDashes: false,
				enableYo: false, enableWordRepeats: false
			};

		default:
			return {};
	}
}
