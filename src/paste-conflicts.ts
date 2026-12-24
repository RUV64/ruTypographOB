/**
 * Совместимость paste-обработки с другими плагинами.
 *
 * Многие плагины переписывают вставляемый текст и подписываются на то же
 * документированное событие Obsidian `workspace.on('editor-paste')`:
 *   • Excel to Markdown Table / Paste Table — превращают таблицы в Markdown;
 *   • NamedLinks / Auto Link Title — подставляют заголовок страницы в ссылку.
 *
 * Чтобы не мешать им, ruTypographOB уступает: пока включён хотя бы один
 * такой плагин, наша paste-типографика не перехватывает событие — вставку
 * обрабатывают они (и штатный Obsidian). Список сознательно короткий —
 * только те плагины, что реально меняют вставляемый текст; его легко
 * дополнить при появлении новых.
 *
 * Модуль не зависит от Obsidian: обращается к менеджеру плагинов через
 * минимальный структурный тип, поэтому его можно тестировать без API.
 */

/** ID плагинов, которые обрабатывают вставку и/или переписывают её текст. */
export const PASTE_PLUGIN_IDS: readonly string[] = [
	// Таблицы из буфера обмена → Markdown.
	'obsidian-excel-to-markdown-table',
	'easy-paste-table',
	'ecu-tables',
	// Ссылки с заголовком страницы.
	'named-links',
	'obsidian-auto-link-title',
	'paste-link-with-title',
	'link-title-on-paste',
	'title-as-link-text',
	// Прочие преобразователи вставки.
	'paste-transform',
	'smart-paste',
	'paste-reformatter',
	'paste-as-ascii-table'
];

/**
 * Минимальная форма менеджера плагинов Obsidian, которой достаточно для
 * определения включённых плагинов. Поля недокументированные (внутренний API),
 * поэтому читаем их защищённо.
 */
export interface PluginHostLike {
	plugins?: {
		enabledPlugins?: Set<string> | Record<string, unknown>;
		plugins?: Record<string, unknown>;
	};
}

/** Множество ID включённых плагинов; пустое, если API недоступен. */
export function enabledPluginIds(app: unknown): Set<string> {
	const manager = (app as PluginHostLike).plugins;
	const source = manager?.enabledPlugins ?? manager?.plugins;
	if (!source) return new Set();
	return source instanceof Set ? new Set(source) : new Set(Object.keys(source));
}

/** Включённые плагины из {@link PASTE_PLUGIN_IDS}, которым уступает наша обработка. */
export function findActivePastePlugins(app: unknown): string[] {
	const enabled = enabledPluginIds(app);
	return PASTE_PLUGIN_IDS.filter((id) => enabled.has(id));
}
