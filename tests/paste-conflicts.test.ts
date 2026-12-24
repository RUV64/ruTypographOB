import { describe, it, expect } from 'vitest';
import {
	PASTE_PLUGIN_IDS,
	enabledPluginIds,
	findActivePastePlugins,
	type PluginHostLike
} from '../src/paste-conflicts';

/**
 * Совместимость paste-обработки: определение включённых плагинов,
 * которым уступает наша вставка (Paste Table, NamedLinks и т. п.).
 */
describe('enabledPluginIds', () => {
	it('нет менеджера плагинов → пусто', () => {
		expect(enabledPluginIds({})).toEqual(new Set());
	});

	it('читает enabledPlugins как Set', () => {
		const app: PluginHostLike = {
			plugins: { enabledPlugins: new Set(['named-links', 'other']) }
		};
		expect(enabledPluginIds(app)).toEqual(new Set(['named-links', 'other']));
	});

	it('читает enabledPlugins как объект-словарь', () => {
		const app: PluginHostLike = {
			plugins: { enabledPlugins: { 'named-links': true } }
		};
		expect(enabledPluginIds(app)).toEqual(new Set(['named-links']));
	});

	it('fallback на plugins, если enabledPlugins нет', () => {
		const app: PluginHostLike = {
			plugins: { plugins: { 'easy-paste-table': {} } }
		};
		expect(enabledPluginIds(app)).toEqual(new Set(['easy-paste-table']));
	});
});

describe('findActivePastePlugins', () => {
	it('без конфликтов → пустой список', () => {
		const app: PluginHostLike = {
			plugins: { enabledPlugins: new Set(['calendar', 'dataview']) }
		};
		expect(findActivePastePlugins(app)).toEqual([]);
	});

	it('возвращает только включённые плагины из списка', () => {
		const app: PluginHostLike = {
			plugins: { enabledPlugins: new Set(['named-links', 'calendar', 'ecu-tables']) }
		};
		expect(findActivePastePlugins(app)).toEqual(['ecu-tables', 'named-links']);
	});

	it('порядок результата следует за PASTE_PLUGIN_IDS', () => {
		const app: PluginHostLike = {
			plugins: { enabledPlugins: new Set(PASTE_PLUGIN_IDS) }
		};
		expect(findActivePastePlugins(app)).toEqual([...PASTE_PLUGIN_IDS]);
	});

	it('нет менеджера плагинов → пустой список', () => {
		expect(findActivePastePlugins({})).toEqual([]);
	});

	it('список содержит названные в задаче плагины', () => {
		for (const id of ['obsidian-excel-to-markdown-table', 'named-links', 'title-as-link-text']) {
			expect(PASTE_PLUGIN_IDS).toContain(id);
		}
	});
});
