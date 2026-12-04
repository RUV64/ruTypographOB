/**
 * Профили заметок через frontmatter (релиз 3.0, §3).
 *
 * Если включена настройка `enableFrontmatterProfiles`, при обработке заметки
 * читается ключ `rutypograph` во frontmatter:
 *   • встроенный пресет: `strict` | `soft` | `publishing` | `hyphens-only`;
 *   • пользовательский профиль из `customProfilesJson`;
 *   • `off` — не обрабатывать заметку.
 *
 * Модуль headless: не импортирует `obsidian`, легко тестируется.
 */
import type { RushyfenSettings } from './types';
import { getPresetValues } from './rules/presets';
import type { PresetId } from './rules/types';

/** Встроенные имена пресетов. */
export const PRESET_NAMES: readonly PresetId[] = ['strict', 'soft', 'publishing', 'hyphens-only'];

/** Пользовательские профили: имя → частичные настройки. */
export type ProfileMap = Record<string, Partial<RushyfenSettings>>;

export type FrontmatterProfile = string | 'off' | null;

/**
 * Разбирает JSON пользовательских профилей. Возвращает только объекты;
 * некорректный JSON или иная форма → пустая карта (не бросаем).
 */
export function parseCustomProfiles(json: string): ProfileMap {
	let data: unknown;
	try {
		data = JSON.parse(json || '{}');
	} catch {
		return {};
	}
	if (!data || typeof data !== 'object' || Array.isArray(data)) return {};

	const out: ProfileMap = {};
	for (const [name, value] of Object.entries(data as Record<string, unknown>)) {
		if (value && typeof value === 'object' && !Array.isArray(value)) {
			out[name] = value as Partial<RushyfenSettings>;
		}
	}
	return out;
}

/**
 * Разбирает значение frontmatter `rutypograph` с учётом известных имён
 * (встроенные пресеты + пользовательские профили).
 */
export function parseFrontmatterProfile(
	value: unknown,
	known: ReadonlySet<string> = new Set(PRESET_NAMES)
): FrontmatterProfile {
	if (value === 'off') return 'off';
	if (typeof value === 'string' && known.has(value)) return value;
	return null;
}

/**
 * Возвращает эффективные настройки для профиля: встроенный пресет + переопределения
 * пользовательского профиля (последние приоритетнее). `off`/`null` не меняют настройки.
 */
export function applyProfile(
	settings: RushyfenSettings,
	profile: FrontmatterProfile,
	custom: ProfileMap = {}
): RushyfenSettings {
	if (!profile || profile === 'off') return settings;
	return { ...settings, ...getPresetValues(profile), ...custom[profile] };
}

/**
 * Разбирает JSON соответствия «папка → профиль».
 * Ключи нормализуются без завершающего слэша; пустые значения отбрасываются.
 */
export function parseFolderProfiles(json: string): Record<string, string> {
	let data: unknown;
	try {
		data = JSON.parse(json || '{}');
	} catch {
		return {};
	}
	if (!data || typeof data !== 'object' || Array.isArray(data)) return {};

	const out: Record<string, string> = {};
	for (const [folder, name] of Object.entries(data as Record<string, unknown>)) {
		if (typeof name === 'string' && name) out[folder.replace(/\/+$/, '')] = name;
	}
	return out;
}

/** Профиль для папки: самый длинный подходящий префикс (или null). */
export function resolveFolderProfile(folder: string, map: Record<string, string>): string | null {
	const norm = folder.replace(/\/+$/, '');
	let best: string | null = null;
	let bestLength = -1;

	for (const [prefix, name] of Object.entries(map)) {
		const matches = prefix === '' || norm === prefix || norm.startsWith(prefix + '/');
		if (matches && prefix.length > bestLength) {
			bestLength = prefix.length;
			best = name;
		}
	}
	return best;
}
