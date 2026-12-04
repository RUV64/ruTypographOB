/**
 * Импорт/экспорт настроек (релиз 3.0, §3).
 *
 * Экспорт — весь объект настроек в JSON (включая поля профилей).
 * Импорт — безопасный: берём только известные ключи и только при совпадении
 * типа значения с типом по умолчанию. Модуль headless.
 */
import type { RushyfenSettings } from './types';
import { DEFAULT_SETTINGS } from './defaults';

/** Сериализует настройки в читаемый JSON. */
export function exportSettings(settings: RushyfenSettings): string {
	return JSON.stringify(settings, null, 2);
}

export interface ImportResult {
	values: Partial<RushyfenSettings>;
	/** Ключи, которых нет в настройках плагина. */
	unknown: string[];
	/** Ключи с несовпадающим типом значения. */
	incompatible: string[];
	error: 'json' | 'shape' | null;
}

/**
 * Разбирает JSON и оставляет только известные ключи с подходящим типом.
 * Не бросает: ошибки возвращаются в поле `error`.
 */
export function parseImportedSettings(json: string): ImportResult {
	let data: unknown;
	try {
		data = JSON.parse(json);
	} catch {
		return { values: {}, unknown: [], incompatible: [], error: 'json' };
	}
	if (!data || typeof data !== 'object' || Array.isArray(data)) {
		return { values: {}, unknown: [], incompatible: [], error: 'shape' };
	}

	const defaults = DEFAULT_SETTINGS as unknown as Record<string, unknown>;
	const values: Record<string, unknown> = {};
	const unknown: string[] = [];
	const incompatible: string[] = [];

	for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
		if (!(key in defaults)) {
			unknown.push(key);
			continue;
		}
		if (typeof value !== typeof defaults[key]) {
			incompatible.push(key);
			continue;
		}
		values[key] = value;
	}

	return { values: values as Partial<RushyfenSettings>, unknown, incompatible, error: null };
}
