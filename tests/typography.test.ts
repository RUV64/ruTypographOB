import { describe, it, expect, vi, beforeEach } from 'vitest';
import { applyTypography, removeAllTypography, TypographerHost } from '../src/typography';
import { DEFAULT_SETTINGS } from '../src/defaults';
import { Notice } from './_mocks/obsidian';

// Мокаем модалки — они открывают UI, в тестах не нужны
vi.mock('../src/preview-modal', () => ({
	PreviewModal: vi.fn().mockImplementation((_app, _orig, _res, _stats, _isSel, onApply) => ({
		open: () => onApply()  // сразу применяем
	}))
}));
vi.mock('../src/confirm-modal', () => ({
	ConfirmModal: vi.fn().mockImplementation((_app, _t, _m, _l, onConfirm) => ({
		open: () => onConfirm()
	}))
}));

function makeEditor(text: string, selection = '') {
	const lines = text.split('\n');
	let cursorLine = 0, cursorCh = 0;
	let currentSelection = selection;
	return {
		getValue: () => text,
		getSelection: () => currentSelection,
		replaceSelection: vi.fn((s: string) => { currentSelection = s; }),
		getCursor: () => ({ line: cursorLine, ch: cursorCh }),
		setCursor: vi.fn((pos: any) => { cursorLine = pos.line; cursorCh = pos.ch; }),
		lineCount: () => lines.length,
		getLine: (n: number) => lines[n] ?? '',
		replaceRange: vi.fn()
	} as any;
}

function makeHost(overrides = {}): TypographerHost {
	return {
		app: {} as any,
		settings: { ...DEFAULT_SETTINGS, ...overrides },
		hypher: {
			hyphenate: (w: string) => w.length > 5 ? [w.slice(0, 2), w.slice(2)] : [w]
		} as any,
		yoDictionary: {},
		yoStatus: { loaded: false, count: 0, path: '', error: null },
		saveSettings: vi.fn()
	};
}

beforeEach(() => Notice.clear());

describe('applyTypography', () => {
	it('весь файл — заменяет содержимое (кавычки + переносы)', () => {
		const editor = makeEditor('Он сказал "привет".');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'full');
		expect(editor.replaceRange).toHaveBeenCalled();
		const newText = editor.replaceRange.mock.calls[0][0];
		// Убираем SHY, чтобы не зависеть от фейкового hypher
		const stripped = newText.replace(/\u00AD/g, '');
		expect(stripped).toContain('«привет»');
	});

	it('есть выделение — заменяет только выделение', () => {
		const editor = makeEditor('a "b" c', '"b"');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'full');
		expect(editor.replaceSelection).toHaveBeenCalledWith('«b»');
		expect(editor.replaceRange).not.toHaveBeenCalled();
	});

	it('ничего не изменилось — Notice «Изменений не найдено»', () => {
		const editor = makeEditor('просто текст');
		// Отключаем ВСЕ правила, чтобы текст не менялся
		const off: Record<string, unknown> = { showPreview: false };
		for (const k of Object.keys(DEFAULT_SETTINGS)) {
			if (k.startsWith('enable') && typeof (DEFAULT_SETTINGS as any)[k] === 'boolean') {
				off[k] = false;
			}
		}
		const host = makeHost(off);
		applyTypography(host, editor, 'full');
		expect(Notice.instances.some(n => n.message.includes('Изменений не найдено'))).toBe(true);
	});

	it('режим hyphens-only — только переносы, кавычки не трогаются', () => {
		const editor = makeEditor('программирование и "кавычки"');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'hyphens-only');
		const newText = editor.replaceRange.mock.calls[0][0];
		// 1. SHY есть
		expect(newText).toContain('\u00AD');
		// 2. Кавычки остались прямыми (не «ёлочки»)
		expect(newText).toContain('"');
		expect(newText).not.toContain('«');
		expect(newText).not.toContain('»');
	});

	it('режим typography-only — без переносов', () => {
		const editor = makeEditor('программирование и "кавычки"');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'typography-only');
		const newText = editor.replaceRange.mock.calls[0][0];
		// SHY нет (переносы отключены)
		expect(newText).not.toContain('\u00AD');
		// Кавычки заменены
		expect(newText).toContain('«кавычки»');
	});

	it('превью включено — модалка вызывается', () => {
		const editor = makeEditor('"x"');
		const host = makeHost({ showPreview: true });
		applyTypography(host, editor, 'full');
		expect(editor.replaceRange).toHaveBeenCalled();
	});

	it('ёфикатор включён без словаря — Notice', () => {
		const editor = makeEditor('елка');
		const host = makeHost({ enableYo: true, showPreview: false });
		applyTypography(host, editor, 'full');
		expect(Notice.instances.some(n => n.message.includes('словарь не загружен'))).toBe(true);
	});
    it('ёфикатор + ё-слово в customReplacements — без Notice', () => {
        const editor = makeEditor('елка');
        const host = makeHost({
            enableYo: true,
            showPreview: false,
            customReplacements: 'ёлка'
        });
        applyTypography(host, editor, 'full');
        expect(Notice.instances.some(n => n.message.includes('словарь не загружен'))).toBe(false);
    });

    it('ёфикатор + ё-слово в customReplacements — Notice не показывается', () => {
	    const editor = makeEditor('елка');
	    const host = makeHost({
		    enableYo: true,
		    showPreview: false,
		    customReplacements: 'ёлка'
	    });
	    applyTypography(host, editor, 'full');
	    expect(Notice.instances.some(n => n.message.includes('словарь не загружен'))).toBe(false);
    });

});

describe('removeAllTypography', () => {
	it('удаляет NBSP/SHY', () => {
		const editor = makeEditor('a\u00A0b\u00ADc');
		const host = makeHost();
		removeAllTypography(host, editor);
		const newText = editor.replaceRange.mock.calls[0][0];
		expect(newText).toBe('a bc');
	});

	it('ничего не было — Notice', () => {
		const editor = makeEditor('чистый текст');
		const host = makeHost();
		removeAllTypography(host, editor);
		expect(Notice.instances.some(n => n.message.includes('не найдено'))).toBe(true);
	});

	it('HTML-сущности тоже удаляются', () => {
		const editor = makeEditor('a&nbsp;b&shy;c');
		const host = makeHost();
		removeAllTypography(host, editor);
		const newText = editor.replaceRange.mock.calls[0][0];
		expect(newText).toBe('a bc');
	});
});
