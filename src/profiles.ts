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
import { DEFAULT_SETTINGS } from './defaults';
import { getPresetValues } from './rules/presets';
import type { PresetId } from './rules/types';

/** Встроенные имена пресетов. */
export const PRESET_NAMES: readonly PresetId[] = ['strict', 'soft', 'publishing', 'hyphens-only'];

/** Пользовательские профили: имя → частичные настройки. */
export type ProfileMap = Record<string, Partial<RushyfenSettings>>;

export type FrontmatterProfile = string | null;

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
			out[name] = value;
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

/**
 * Разбирает JSON соответствия «тег → профиль». Теги нормализуются без `#`
 * и в нижнем регистре; пустые значения отбрасываются.
 */
export function parseTagProfiles(json: string): Record<string, string> {
	let data: unknown;
	try {
		data = JSON.parse(json || '{}');
	} catch {
		return {};
	}
	if (!data || typeof data !== 'object' || Array.isArray(data)) return {};

	const out: Record<string, string> = {};
	for (const [tag, name] of Object.entries(data as Record<string, unknown>)) {
		if (typeof name === 'string' && name) out[tag.replace(/^#/, '').toLowerCase()] = name;
	}
	return out;
}

/** Собирает теги заметки (frontmatter `tags`/`tag` + инлайновые) без `#`, нижний регистр. */
export function collectNoteTags(frontmatterTags: unknown, inlineTags: readonly string[] = []): string[] {
	const out = new Set<string>();
	const add = (t: unknown): void => {
		if (typeof t !== 'string') return;
		const v = t.replace(/^#/, '').trim().toLowerCase();
		if (v) out.add(v);
	};
	if (Array.isArray(frontmatterTags)) for (const t of frontmatterTags) add(t);
	else add(frontmatterTags);
	for (const t of inlineTags) add(t);
	return [...out];
}

/** Профиль по тегам: первый тег (по порядку), для которого есть запись. */
export function resolveTagProfile(tags: readonly string[], map: Record<string, string>): string | null {
	for (const tag of tags) {
		const name = map[tag.replace(/^#/, '').toLowerCase()];
		if (name) return name;
	}
	return null;
}

/** Ключи-настройки самих профилей — не попадают в снимок профиля. */
const PROFILE_KEYS = new Set(['customProfilesJson', 'folderProfilesJson', 'tagProfilesJson']);

/**
 * Снимок текущих настроек для профиля: только ключи, отличающиеся от значений
 * по умолчанию (компактно и не «залипает» на старых дефолтах).
 */
export function profileSnapshot(settings: RushyfenSettings): Partial<RushyfenSettings> {
	const src = settings as unknown as Record<string, unknown>;
	const defaults = DEFAULT_SETTINGS as unknown as Record<string, unknown>;
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(src)) {
		if (PROFILE_KEYS.has(k)) continue;
		if (defaults[k] !== v) out[k] = v;
	}
	return out as Partial<RushyfenSettings>;
}

/** Имена профилей из JSON (в порядке появления). */
export function listProfileNames(json: string): string[] {
	return Object.keys(parseCustomProfiles(json));
}

/** Удаляет профиль по имени; возвращает новый JSON. */
export function removeProfile(json: string, name: string): string {
	const map = parseCustomProfiles(json);
	delete map[name];
	return JSON.stringify(map, null, 2);
}

/**
 * Добавляет профиль `name` со снимком настроек; возвращает новый JSON.
 * Возвращает null, если имя пустое или уже занято.
 */
export function addProfile(
	json: string,
	name: string,
	snapshot: Partial<RushyfenSettings>
): string | null {
	const trimmed = name.trim();
	if (!trimmed) return null;
	const map = parseCustomProfiles(json);
	if (trimmed in map) return null;
	map[trimmed] = snapshot;
	return JSON.stringify(map, null, 2);
}
