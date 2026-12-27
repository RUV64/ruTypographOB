/**
 * Интеграция с панелью `vl-tools` (VL-контракт, уровень 1).
 *
 * Публикуем провайдер `{ pluginId, pluginName, version, groups, handlers }`:
 * `vl-tools` строит по нему кнопки панели с группами и иконками — без ручной
 * настройки «Внешние команды». Контракт — `vl-tools/docs/vl-contract.md`.
 *
 * Модуль headless (кроме `obsidian`-типов и `t()`): не тянет CodeMirror/Obsidian
 * в рантайме. Регистрация идемпотентна — `vl-tools` хранит провайдеров по
 * `pluginId`, повторный вызов перезаписывает.
 *
 * Сервисные команды (импорт/экспорт настроек, ё-слов, «что нового») в провайдер
 * намеренно НЕ попадают: панель инструментов — про работу с текстом.
 */
import type { App, Editor } from 'obsidian';
import { t } from './i18n';

/** id плагина Obsidian (= префикс команд `rutypograph-ob:`). */
export const VL_PROVIDER_ID = 'rutypograph-ob';

/**
 * Версия VL-контракта (semver). Совместимость — по мажорной версии;
 * текущий контракт `vl-tools` — `1.0.0`.
 */
export const VL_CONTRACT_VERSION = '1.0.0';

/** Контекст, который `vl-tools` передаёт обработчику. */
export interface VlEditorContext {
	/** Активный редактор (или `null` у «прикладных» действий). */
	editor: Editor | null;
	/** Текущее выделение. */
	selection: string;
}

/** Описание группы обработчиков. */
export interface VlGroupDescriptor {
	id: string;
	/** Локализованное название (приоритет). */
	title: string;
	icon?: string;
	order?: number;
}

/** Описание одного обработчика (кнопки панели). */
export interface VlHandlerDescriptor {
	id: string;
	title: string;
	group: string;
	icon?: string;
	/** Полный id команды Obsidian — для подсказки и отката на уровень 0. */
	command?: string;
	/** Доступность обработчика в контексте. */
	available?(ctx: VlEditorContext): boolean;
	run(ctx: VlEditorContext): void | Promise<void>;
}

/** Провайдер обработчиков, публикуемый внешним плагином. */
export interface VlHandlersProvider {
	pluginId: string;
	pluginName: string;
	version: string;
	groups: VlGroupDescriptor[];
	handlers: VlHandlerDescriptor[];
}

/** Runtime-API `vl-tools` (доступно как `plugin.api`). */
interface VlApi {
	readonly version: string;
	registerHandlers(provider: VlHandlersProvider): void;
	unregisterHandlers(pluginId: string): void;
}

/** Форма недокументированного `app.plugins` Obsidian. */
interface AppWithPlugins {
	plugins?: {
		plugins?: Record<string, { api?: VlApi } | undefined>;
	};
}

/** Runtime-API `vl-tools` или `null`, если плагин не загружен/выключен. */
export function getVlApi(app: App): VlApi | null {
	const plugins = (app as unknown as AppWithPlugins).plugins?.plugins;
	return plugins?.['vl-tools']?.api ?? null;
}

/**
 * Публикует провайдер в `vl-tools`.
 * @returns `false`, если `vl-tools` недоступен (можно повторить позже).
 */
export function publishProvider(app: App, provider: VlHandlersProvider): boolean {
	const api = getVlApi(app);
	if (!api) return false;
	api.registerHandlers(provider);
	return true;
}

/** Снимает регистрацию провайдера (при выгрузке плагина). */
export function unpublishProvider(app: App): void {
	getVlApi(app)?.unregisterHandlers(VL_PROVIDER_ID);
}

/**
 * Хост, реализуемый плагином: мост между описанием обработчиков и методами
 * типографики. Так модуль остаётся чистым и тестируемым без Obsidian.
 */
export interface VlProviderHost {
	/** Типографика/переносы (нужен редактор). */
	applyTypography(editor: Editor | null, mode: 'full' | 'typography-only' | 'hyphens-only'): void;
	removeAllTypography(editor: Editor | null): void;
	checkTypography(editor: Editor | null): void;
	reportYo(editor: Editor | null): void;
	addYoWord(editor: Editor | null): void;
	/** Переключатели и операции, не требующие редактора. */
	toggleLiveMode(): void;
	toggleHints(): void;
	toggleInvisible(): void;
	batchFolder(): void;
	rollbackBatch(): void;
}

/** Группа требует активный редактор. */
function needsEditor(ctx: VlEditorContext): boolean {
	return ctx.editor !== null;
}

/** Полный id команды Obsidian для обработчика. */
function commandId(id: string): string {
	return `${VL_PROVIDER_ID}:${id}`;
}

/** Собирает провайдер `vl-tools` из хоста: группы, обработчики, иконки. */
export function buildVlProvider(host: VlProviderHost): VlHandlersProvider {
	return {
		pluginId: VL_PROVIDER_ID,
		pluginName: t('vl.pluginName'),
		version: VL_CONTRACT_VERSION,
		groups: [
			{ id: 'typography', title: t('vl.groups.typography'), icon: 'sparkles', order: 1 },
			{ id: 'yo', title: t('settings.groups.yo'), icon: 'text-cursor-input', order: 2 },
			{ id: 'view', title: t('vl.groups.view'), icon: 'eye', order: 3 },
			{ id: 'batch', title: t('vl.groups.batch'), icon: 'folder-cog', order: 4 }
		],
		handlers: [
			// ─── Типографика ────────────────────────────────────────────────
			{
				id: 'apply-typography',
				title: t('commands.applyTypography'),
				group: 'typography', icon: 'sparkles',
				command: commandId('apply-typography'),
				available: needsEditor,
				run: (ctx) => host.applyTypography(ctx.editor, 'typography-only')
			},
			{
				id: 'apply-hyphens',
				title: t('commands.applyHyphens'),
				group: 'typography', icon: 'text-cursor-input',
				command: commandId('apply-hyphens'),
				available: needsEditor,
				run: (ctx) => host.applyTypography(ctx.editor, 'hyphens-only')
			},
			{
				id: 'apply-hyphens-and-typography',
				title: t('commands.applyHyphensAndTypography'),
				group: 'typography', icon: 'wand-2',
				command: commandId('apply-hyphens-and-typography'),
				available: needsEditor,
				run: (ctx) => host.applyTypography(ctx.editor, 'full')
			},
			{
				id: 'remove-all-typography',
				title: t('commands.removeAllTypography'),
				group: 'typography', icon: 'eraser',
				command: commandId('remove-all-typography'),
				available: needsEditor,
				run: (ctx) => host.removeAllTypography(ctx.editor)
			},
			{
				id: 'typograph-check',
				title: t('commands.typographCheck'),
				group: 'typography', icon: 'list-checks',
				command: commandId('typograph-check'),
				available: needsEditor,
				run: (ctx) => host.checkTypography(ctx.editor)
			},
			// ─── Ёфикатор ───────────────────────────────────────────────────
			{
				id: 'yoficator-report',
				title: t('commands.yoficatorReport'),
				group: 'yo', icon: 'file-search',
				command: commandId('yoficator-report'),
				available: needsEditor,
				run: (ctx) => host.reportYo(ctx.editor)
			},
			{
				id: 'add-yo-word',
				title: t('commands.addYoWord'),
				group: 'yo', icon: 'plus',
				command: commandId('add-yo-word'),
				available: needsEditor,
				run: (ctx) => host.addYoWord(ctx.editor)
			},
			// ─── Вид ────────────────────────────────────────────────────────
			{
				id: 'toggle-live-mode',
				title: t('commands.toggleLiveMode'),
				group: 'view', icon: 'zap',
				command: commandId('toggle-live-mode'),
				run: () => host.toggleLiveMode()
			},
			{
				id: 'toggle-invisible-chars',
				title: t('commands.toggleInvisible'),
				group: 'view', icon: 'eye',
				command: commandId('toggle-invisible-chars'),
				run: () => host.toggleInvisible()
			},
			{
				id: 'toggle-hints',
				title: t('commands.toggleHints'),
				group: 'view', icon: 'highlighter',
				command: commandId('toggle-hints'),
				run: () => host.toggleHints()
			},
			// ─── Пакетная обработка ─────────────────────────────────────────
			{
				id: 'typograph-folder',
				title: t('commands.typographFolder'),
				group: 'batch', icon: 'folder-cog',
				command: commandId('typograph-folder'),
				run: () => host.batchFolder()
			},
			{
				id: 'rollback-last-batch',
				title: t('commands.rollbackBatch'),
				group: 'batch', icon: 'undo-2',
				command: commandId('rollback-last-batch'),
				run: () => host.rollbackBatch()
			}
		]
	};
}
