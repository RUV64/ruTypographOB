import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	buildVlProvider, getVlApi, publishProvider, unpublishProvider,
	VL_PROVIDER_ID, VL_CONTRACT_VERSION,
	type VlProviderHost
} from '../src/vl-tools';
import { setLocale, t } from '../src/i18n';

/** Хост-заглушка: считает вызовы. */
function hostStub(): VlProviderHost {
	return {
		applyTypography: vi.fn(),
		removeAllTypography: vi.fn(),
		checkTypography: vi.fn(),
		reportYo: vi.fn(),
		addYoWord: vi.fn(),
		toggleLiveMode: vi.fn(),
		toggleHints: vi.fn(),
		toggleInvisible: vi.fn(),
		batchFolder: vi.fn(),
		rollbackBatch: vi.fn()
	};
}

/** Фейковый `app` с загруженным `vl-tools`. */
function appWithApi(api?: Record<string, unknown>) {
	return { plugins: { plugins: { 'vl-tools': { api } } } } as any;
}

const editor = { getSelection: () => '' } as any;

beforeEach(() => setLocale('ru'));

describe('buildVlProvider', () => {
	it('объявляет id, имя и версию контракта', () => {
		const provider = buildVlProvider(hostStub());
		expect(provider.pluginId).toBe(VL_PROVIDER_ID);
		expect(provider.pluginName).toBe(t('vl.pluginName'));
		expect(provider.version).toBe(VL_CONTRACT_VERSION);
	});

	it('содержит группы типографики, ёфикации, вида и пакетной обработки', () => {
		const provider = buildVlProvider(hostStub());
		expect(provider.groups.map((g) => g.id)).toEqual(['typography', 'yo', 'view', 'batch']);
	});

	it('каждый обработчик ссылается на существующую группу и имеет title', () => {
		const provider = buildVlProvider(hostStub());
		const groupIds = new Set(provider.groups.map((g) => g.id));
		for (const handler of provider.handlers) {
			expect(groupIds.has(handler.group)).toBe(true);
			expect(handler.title.length).toBeGreaterThan(0);
		}
	});

	it('не публикует сервисные команды (настройки, ё-слова, «что нового»)', () => {
		const ids = buildVlProvider(hostStub()).handlers.map((h) => h.id);
		for (const service of [
			'show-whats-new', 'export-settings', 'import-settings',
			'export-yo-words', 'import-yo-words', 'manage-yo-words'
		]) {
			expect(ids).not.toContain(service);
		}
	});

	it('редакторные обработчики доступны только при активном редакторе', () => {
		const provider = buildVlProvider(hostStub());
		const apply = provider.handlers.find((h) => h.id === 'apply-typography')!;
		expect(apply.available?.({ editor, selection: '' })).toBe(true);
		expect(apply.available?.({ editor: null, selection: '' })).toBe(false);
	});

	it('run передаёт режим и редактор в хост', () => {
		const host = hostStub();
		const provider = buildVlProvider(host);
		provider.handlers.find((h) => h.id === 'apply-typography')!.run({ editor, selection: '' });
		provider.handlers.find((h) => h.id === 'apply-hyphens')!.run({ editor, selection: '' });
		provider.handlers.find((h) => h.id === 'apply-hyphens-and-typography')!.run({ editor, selection: '' });
		expect(host.applyTypography).toHaveBeenNthCalledWith(1, editor, 'typography-only');
		expect(host.applyTypography).toHaveBeenNthCalledWith(2, editor, 'hyphens-only');
		expect(host.applyTypography).toHaveBeenNthCalledWith(3, editor, 'full');
	});

	it('переключатели вида не требуют редактора', () => {
		const host = hostStub();
		const provider = buildVlProvider(host);
		provider.handlers.find((h) => h.id === 'toggle-live-mode')!.run({ editor: null, selection: '' });
		expect(host.toggleLiveMode).toHaveBeenCalled();
	});

	it('каждый обработчик вызывает соответствующий метод хоста', () => {
		const host = hostStub();
		const provider = buildVlProvider(host);
		// Запускаем все обработчики с активным редактором.
		for (const handler of provider.handlers) handler.run({ editor, selection: '' });

		expect(host.applyTypography).toHaveBeenCalledTimes(3);
		expect(host.removeAllTypography).toHaveBeenCalledWith(editor);
		expect(host.checkTypography).toHaveBeenCalledWith(editor);
		expect(host.reportYo).toHaveBeenCalledWith(editor);
		expect(host.addYoWord).toHaveBeenCalledWith(editor);
		expect(host.toggleLiveMode).toHaveBeenCalled();
		expect(host.toggleHints).toHaveBeenCalled();
		expect(host.toggleInvisible).toHaveBeenCalled();
		expect(host.batchFolder).toHaveBeenCalled();
		expect(host.rollbackBatch).toHaveBeenCalled();
		// У каждого обработчика задан полный id команды Obsidian.
		for (const handler of provider.handlers) {
			expect(handler.command).toBe(`${VL_PROVIDER_ID}:${handler.id}`);
		}
	});
});

describe('publishProvider / unpublishProvider', () => {
	it('getVlApi — null без плагина или api', () => {
		expect(getVlApi({} as any)).toBeNull();
		expect(getVlApi(appWithApi(undefined))).toBeNull();
	});

	it('publishProvider возвращает false, если vl-tools недоступен', () => {
		expect(publishProvider({} as any, buildVlProvider(hostStub()))).toBe(false);
	});

	it('publishProvider регистрирует провайдер', () => {
		const registerHandlers = vi.fn();
		const app = appWithApi({ registerHandlers, unregisterHandlers: vi.fn() });
		expect(publishProvider(app, buildVlProvider(hostStub()))).toBe(true);
		expect(registerHandlers).toHaveBeenCalledTimes(1);
		expect(registerHandlers.mock.calls[0][0].pluginId).toBe(VL_PROVIDER_ID);
	});

	it('unpublishProvider снимает регистрацию по id плагина', () => {
		const unregisterHandlers = vi.fn();
		const app = appWithApi({ registerHandlers: vi.fn(), unregisterHandlers });
		unpublishProvider(app);
		expect(unregisterHandlers).toHaveBeenCalledWith(VL_PROVIDER_ID);
	});

	it('unpublishProvider не падает без vl-tools', () => {
		expect(() => unpublishProvider({} as any)).not.toThrow();
	});
});
