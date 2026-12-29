import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requireApiVersion, Setting } from './_mocks/obsidian';
import { setLocale, t } from '../src/i18n';
import { DEFAULT_SETTINGS } from '../src/defaults';
import { PreviewModal } from '../src/preview-modal';
import { RushyfenSettingTab } from '../src/settings-tab';
import manifest from '../manifest.json';
import versions from '../versions.json';

const app = {} as any;

function makePlugin(): any {
	return {
		app,
		manifest,
		settings: { ...DEFAULT_SETTINGS },
		yoStatus: { loaded: true, count: 0, path: '', error: null, source: 'builtin' },
		saveSettings: vi.fn(async () => {}),
		reloadYoDictionary: vi.fn(async () => {}),
		downloadYoDictionary: vi.fn(async () => {}),
		removeYoDictionary: vi.fn(async () => {}),
		applyLiveDecorations: vi.fn(),
		applyLiveHints: vi.fn(),
		updateStatusBar: vi.fn(),
		refreshLocale: vi.fn()
	};
}

function collectText(el: any): string {
	let text = el.textContent ?? '';
	for (const child of el.children ?? []) text += ' ' + collectText(child);
	return text;
}

function findAll(el: any, tag: string): any[] {
	return allNodes(el).filter((n) => n.tagName === tag);
}

/** Все узлы в порядке документа (pre-order), включая корень. */
function allNodes(el: any): any[] {
	const out: any[] = [];
	const walk = (node: any) => {
		out.push(node);
		for (const child of node.children ?? []) walk(child);
	};
	walk(el);
	return out;
}

beforeEach(() => {
	Setting.created = [];
	requireApiVersion.mockReset();
	requireApiVersion.mockReturnValue(true);
	setLocale('ru');
});

describe('мобильная совместимость манифеста', () => {
	it('minAppVersion позволяет установку на старые мобильные сборки и совпадает с versions.json', () => {
		expect(manifest.isDesktopOnly).toBe(false);
		// Настройки умеют рендериться без декларативного API (1.13+), поэтому
		// планка ниже 1.13 — иначе мобильные Obsidian старее 1.13 не поставят плагин.
		const [major, minor] = manifest.minAppVersion.split('.').map(Number);
		expect(major * 100 + minor).toBeLessThanOrEqual(113);
		expect(versions[manifest.version as keyof typeof versions]).toBe(manifest.minAppVersion);
	});
});

describe('RushyfenSettingTab — фолбэк для Obsidian < 1.13', () => {
	it('display() рендерит настройки из общих определений без декларативного API', () => {
		requireApiVersion.mockReturnValue(false);
		const plugin = makePlugin();
		// Ветка Obsidian < 1.13: нет `PluginSettingTab.update()` и `setDestructive()`.
		const tab = new RushyfenSettingTab(app, plugin);
		(tab as any).update = undefined;

		expect(() => tab.display()).not.toThrow();
		const text = collectText(tab.containerEl);
		expect(text).toContain(t('settings.language.name'));
		expect(text).toContain(t('settings.groups.hyphens'));
		expect(text).toContain(t('settings.groups.advanced'));
		expect(Setting.created.length).toBeGreaterThan(20);

		// Сворачиваемые группы получили кнопку-шеврон и тело для скрытия.
		const group = tab.containerEl.querySelector('.rutypograph-collapsible');
		expect(group).not.toBeNull();
		expect(group?.querySelector('.rutypograph-collapsible-body')).not.toBeNull();

		// Значок «?» (делегированная справка) есть и в императивном фолбэке.
		const help = tab.containerEl.querySelector('.rutypograph-help-link');
		expect(help).not.toBeNull();
		expect(help?.getAttribute('data-help-id')).toBeTruthy();
	});

	it('refresh() вызывает update() на 1.13+ и display() на старых версиях', () => {
		const plugin = makePlugin();
		const tab = new RushyfenSettingTab(app, plugin);
		const update = vi.fn();
		const display = vi.fn();
		tab.update = update;
		tab.display = display;

		requireApiVersion.mockReturnValue(true);
		tab.refresh();
		expect(update).toHaveBeenCalledTimes(1);
		expect(display).not.toHaveBeenCalled();

		requireApiVersion.mockReturnValue(false);
		tab.refresh();
		expect(display).toHaveBeenCalledTimes(1);
	});

	it('фолбэк сохраняет значение переключателя в настройки', () => {
		requireApiVersion.mockReturnValue(false);
		const plugin = makePlugin();
		const tab = new RushyfenSettingTab(app, plugin);
		tab.display();

		const row = Setting.created.find((s) => s.setName.mock.calls.some((c) => c[0] === t('settings.live.enable.name')));
		expect(row).toBeDefined();
		const toggle = row!.controls[0];
		expect(toggle).toBeDefined();

		// Пользователь переключает тумблер — значение уходит в настройки и сохраняется.
		const next = !DEFAULT_SETTINGS.enableLiveMode;
		for (const cb of toggle.onChangeCallbacks) cb(next);
		expect(plugin.settings.enableLiveMode).toBe(next);
		expect(plugin.saveSettings).toHaveBeenCalled();
	});
});

describe('PreviewModal — видимость diff на узком экране', () => {
	const rules = [
		{ id: 'quotes', name: 'Кавычки' },
		{ id: 'dashes', name: 'Тире' }
	];
	const options = {
		rules,
		recompute: () => ({ text: 'После', stats: [] as any[] })
	};

	it('статистика и правила свёрнуты по умолчанию, diff и кнопки видны сразу', () => {
		const onApply = vi.fn();
		const modal = new PreviewModal(
			app, 'До', 'После',
			[{ name: 'Кавычки', count: 2 }, { name: 'Тире', count: 1 }],
			false, onApply, vi.fn(), options
		);
		modal.onOpen();

		const details = findAll(modal.contentEl, 'details');
		expect(details.length).toBe(2);
		expect(details[0].getAttribute('open')).toBeNull();
		expect(details[1].getAttribute('open')).toBeNull();
		// В заголовках свёрнутых секций — число изменений / правил.
		expect(collectText(details[0])).toContain(t('preview.changesByRule'));
		expect(collectText(details[0])).toContain('(2)');
		expect(collectText(details[1])).toContain(t('preview.rules.title'));
		expect(collectText(details[1])).toContain('(2)');

		// Diff и подписи колонок доступны без раскрытия секций.
		expect(modal.contentEl.querySelector('.rutypograph-diff')).not.toBeNull();
		// Заголовок «Было/Стало» виден на десктопе; на узких экранах скрыт CSS.
		const diffHeader = modal.contentEl.querySelector('.rutypograph-diff-header');
		expect(diffHeader).not.toBeNull();
		expect(collectText(diffHeader)).toContain(t('preview.columnBefore'));
		expect(collectText(diffHeader)).toContain(t('preview.columnAfter'));
		expect(modal.contentEl.querySelector('.rutypograph-preview-footer')).not.toBeNull();
		const text = collectText(modal.contentEl);
		expect(text).toContain(t('preview.columnBefore'));
		expect(text).toContain(t('preview.columnAfter'));
		expect(text).toContain(t('preview.apply'));
		expect(text).toContain(t('preview.cancel'));

		// Порядок в документе: diff → свёрнутые секции → кнопки.
		const order = allNodes(modal.contentEl);
		const indexOf = (node: any) => order.indexOf(node);
		const diffIndex = indexOf(modal.contentEl.querySelector('.rutypograph-diff'));
		expect(diffIndex).toBeGreaterThan(-1);
		expect(diffIndex).toBeLessThan(indexOf(details[0]));
		expect(indexOf(details[1])).toBeLessThan(indexOf(modal.contentEl.querySelector('.rutypograph-preview-footer')));
	});

	it('клавиатурные обработчики регистрируются один раз при повторном render()', () => {
		const modal = new PreviewModal(app, 'До', 'После', [], false, vi.fn(), vi.fn(), options);
		modal.onOpen();
		expect(modal.scope.register).toHaveBeenCalledTimes(3);
		// Перерисовка при смене тумблера не клонирует обработчики.
		(modal as any).onlyChanged = true;
		(modal as any).render();
		expect(modal.scope.register).toHaveBeenCalledTimes(3);
	});

	it('применяет изменения по кнопке', () => {
		const onApply = vi.fn();
		const modal = new PreviewModal(app, 'До', 'После', [], false, onApply, vi.fn(), options);
		modal.onOpen();
		const applyBtn = findAll(modal.contentEl, 'button').find((b) => b.textContent === t('preview.apply'));
		applyBtn?.click();
		expect(onApply).toHaveBeenCalledTimes(1);
	});
});
