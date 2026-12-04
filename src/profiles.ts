/**
 * Профили заметок через frontmatter (релиз 3.0, §3).
 *
 * Если включена настройка `enableFrontmatterProfiles`, при обработке заметки
 * читается ключ `rutypograph` во frontmatter:
 *   • `strict` | `soft` | `publishing` | `hyphens-only` — применить пресет;
 *   • `off` — не обрабатывать заметку.
 *
 * Модуль headless: не импортирует `obsidian` (значение frontmatter передаёт
 * вызывающий код), поэтому легко тестируется.
 */
import type { RushyfenSettings } from './types';
import { getPresetValues } from './rules/presets';
import type { PresetId } from './rules/types';

const PRESET_NAMES: ReadonlySet<string> = new Set<PresetId>([
	'strict', 'soft', 'publishing', 'hyphens-only'
]);

export type FrontmatterProfile = PresetId | 'off' | null;

/** Разбирает значение frontmatter `rutypograph`. */
export function parseFrontmatterProfile(value: unknown): FrontmatterProfile {
	if (value === 'off') return 'off';
	if (typeof value === 'string' && PRESET_NAMES.has(value)) return value as PresetId;
	return null;
}

/**
 * Возвращает эффективные настройки для заметки с учётом её профиля.
 * `off`/`null` не должны сюда попадать (проверяется вызывающим кодом),
 * но на всякий случай возвращаем настройки без изменений.
 */
export function applyProfile(settings: RushyfenSettings, profile: FrontmatterProfile): RushyfenSettings {
	if (!profile || profile === 'off') return settings;
	return { ...settings, ...getPresetValues(profile) };
}
