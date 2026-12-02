import { describe, it, expect, vi, beforeEach } from 'vitest';
import { applyTypography, removeAllTypography, type TypographerHost } from '../../src/typography';
import { DEFAULT_SETTINGS } from '../../src/defaults';
import { Notice } from '../../tests/_mocks/obsidian';
import { setLocale } from '../../src/i18n';
import { createHypher } from '../../src/hyphenator';

// Мокаем UI-модалки: сразу подтверждаем действие.
vi.mock('../../src/preview-modal', () => ({
	PreviewModal: vi.fn().mockImplementation(function (_a,_o,_r,_s,_sel,onApply,onDisable) {
		return { open: () => { onDisable?.(); onApply(); } };
	})
}));
vi.mock('../../src/confirm-modal', () => ({
	ConfirmModal: vi.fn().mockImplementation(function (_a,_t,_m,_ok,_cancel,onConfirm) {
		return { open: () => onConfirm() };
	})
}));

const hypher = createHypher();

function makeEditor(text: string, selection = '') {
	const lines = text.split('\n');
	let value = text;
	return {
		getValue: () => value,
		getSelection: () => selection,
		replaceSelection: vi.fn((s: string) => { selection = s; }),
		getCursor: () => ({ line: 0, ch: 0 }),
		setCursor: vi.fn(),
		lineCount: () => lines.length,
		getLine: (n: number) => lines[n] ?? '',
		replaceRange: vi.fn((s: string) => { value = s; })
	} as any;
}

function host(overrides = {}): TypographerHost {
	return {
		app: {} as any,
		settings: { ...DEFAULT_SETTINGS, showPreview: true, ...overrides },
		hypher,
		yoDictionary: new Map(),
		yoStatus: { loaded: false, count: 0, path: '', error: null, source: 'none' },
		saveSettings: vi.fn().mockResolvedValue(undefined)
	};
}

beforeEach(() => {
	Notice.clear();
	setLocale('ru');
});

describe('applyTypography (integration)', () => {
	it('full: применяет к выделению и вызывает onApply', () => {
		const editor = makeEditor('текст', 'Он сказал "привет"');
		const h = host({ enableSoftHyphens: false });
		applyTypography(h, editor, 'full');
		expect(editor.replaceSelection).toHaveBeenCalled();
		const out = editor.replaceSelection.mock.calls[0][0] as string;
		expect(out).toContain('«привет»');
		// чекбокс "не показывать" в моке вызвал disable
		expect(h.saveSettings).toHaveBeenCalled();
		expect(h.settings.showPreview).toBe(false);
	});

	it('typography-only: не добавляет мягкие переносы', () => {
		const editor = makeEditor('программирование');
		applyTypography(host({ showPreview: false }), editor, 'typography-only');
		// изменений нет (переносы отключены режимом) -> редактор не трогается
		expect(editor.replaceRange).not.toHaveBeenCalled();
		expect(editor.replaceSelection).not.toHaveBeenCalled();
	});

	it('hyphens-only: пропускает превью и ставит переносы', () => {
		const editor = makeEditor('программирование');
		applyTypography(host({ showPreview: true }), editor, 'hyphens-only');
		const out = editor.replaceRange.mock.calls[0][0] as string;
		expect(out).toContain('\u00AD');
	});

	it('без изменений — не трогает редактор и показывает notice', () => {
		const editor = makeEditor('просто текст');
		applyTypography(host({ showPreview: false }), editor, 'typography-only');
		expect(editor.replaceRange).not.toHaveBeenCalled();
		expect(Notice.instances.length).toBeGreaterThan(0);
	});
});

describe('removeAllTypography (integration)', () => {
	it('удаляет NBSP/SHY и HTML-сущности после подтверждения', () => {
		const editor = makeEditor('a\u00A0b\u00ADc &nbsp; &shy;');
		removeAllTypography(host(), editor);
		expect(editor.replaceRange).toHaveBeenCalledWith('a bc   ', { line: 0, ch: 0 }, { line: 0, ch: 18 });
	});

	it('ничего не делает, если символов нет', () => {
		const editor = makeEditor('abc');
		removeAllTypography(host(), editor);
		expect(editor.replaceRange).not.toHaveBeenCalled();
	});
});
