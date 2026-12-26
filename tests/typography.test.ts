import { describe, it, expect, vi, beforeEach } from 'vitest';
import { applyTypography, removeAllTypography, TypographerHost } from '../src/typography';
import { DEFAULT_SETTINGS } from '../src/defaults';
import { Notice } from './_mocks/obsidian';
import { setLocale } from '../src/i18n';
import { t } from '../src/i18n';

// ─── Мокаем модалки ────────────────────────────────────────────────────
//
// PreviewModal: (app, original, result, stats, isSelection, onApply, onDisablePreview)
//   → мок вызывает onApply сразу при open().
// ConfirmModal: (app, title, message, confirmLabel, cancelLabel, onConfirm)
//   → мок вызывает onConfirm сразу при open().
//
vi.mock('../src/preview-modal', () => ({
	PreviewModal: vi.fn().mockImplementation(
		function (_app, _orig, _res, _stats, _isSel, onApply, _onDisable, options) {
			return { open: () => onApply(), options };
		}
	)
}));
vi.mock('../src/confirm-modal', () => ({
	ConfirmModal: vi.fn().mockImplementation(
		function (_app, _title, _msg, _confirmLabel, _cancelLabel, onConfirm) {
			return { open: () => onConfirm() };
		}
	)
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
			hyphenate: (w: string) => (w.length > 5 ? [w.slice(0, 2), w.slice(2)] : [w])
		} as any,
		yoDictionary: new Map(),
		yoStatus: { loaded: false, count: 0, path: '', error: null, source: 'none' },
		saveSettings: vi.fn()
	};
}

beforeEach(() => {
	Notice.clear();
	// Тесты проверяют русские Notice-строки — принудительно ставим ru.
	setLocale('ru');
});

describe('applyTypography', () => {
	it('весь файл — заменяет содержимое', () => {
		const editor = makeEditor('Он сказал "привет".');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'full');
		expect(editor.replaceRange).toHaveBeenCalled();
		const newText = editor.replaceRange.mock.calls[0][0];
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
		const off: Record<string, unknown> = { showPreview: false };
		for (const k of Object.keys(DEFAULT_SETTINGS)) {
			if (k.startsWith('enable') && typeof (DEFAULT_SETTINGS as any)[k] === 'boolean') {
				off[k] = false;
			}
		}
		const host = makeHost(off);
		applyTypography(host, editor, 'full');
		expect(Notice.instances.some(n => n.message === t('notices.changesNotFound'))).toBe(true);
	});

	it('режим hyphens-only — только переносы, кавычки не трогаются', () => {
		const editor = makeEditor('программирование и "кавычки"');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'hyphens-only');
		const newText = editor.replaceRange.mock.calls[0][0];
		expect(newText).toContain('\u00AD');
		expect(newText).toContain('"');
		expect(newText).not.toContain('«');
		expect(newText).not.toContain('»');
	});

	it('режим typography-only — без переносов', () => {
		const editor = makeEditor('программирование и "кавычки"');
		const host = makeHost({ showPreview: false });
		applyTypography(host, editor, 'typography-only');
		const newText = editor.replaceRange.mock.calls[0][0];
		expect(newText).not.toContain('\u00AD');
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
		// Проверяем через t() — не завязываемся на конкретную строку
		const expected = t('notices.yoNotLoaded', { error: 'dictionary empty' });
		expect(Notice.instances.some(n => n.message === expected)).toBe(true);
	});

	it('ёфикатор + ё-слово в customReplacements — без Notice', () => {
		const editor = makeEditor('елка');
		const host = makeHost({
			enableYo: true,
			showPreview: false,
			customReplacements: 'ёлка'
		});
		applyTypography(host, editor, 'full');
		const expected = t('notices.yoNotLoaded', { error: 'dictionary empty' });
		expect(Notice.instances.some(n => n.message === expected)).toBe(false);
	});

	it('ошибка правила (некорректная регулярка) → Notice', () => {
		const editor = makeEditor('текст');
		const host = makeHost({
			showPreview: false,
			enableCustomReplacements: true,
			customRulesText: '~(/g -> замена'
		});
		applyTypography(host, editor, 'full');
		expect(Notice.instances.some(n => n.message.includes('/(/'))).toBe(true);
	});

	it('frontmatter-профиль off — пропуск обработки', () => {
		const editor = makeEditor('"x"');
		const host = makeHost({ showPreview: false, enableFrontmatterProfiles: true });
		(host as any).app = {
			workspace: { getActiveFile: () => ({ path: 'note.md', parent: { path: '' } }) },
			metadataCache: { getFileCache: () => ({ frontmatter: { rutypograph: 'off' } }) }
		};
		applyTypography(host, editor, 'full');
		expect(Notice.instances.some(n => n.message === t('notices.skippedByFrontmatter'))).toBe(true);
		expect(editor.replaceRange).not.toHaveBeenCalled();
	});

	it('frontmatter-профиль-пресет применяется', () => {
		const editor = makeEditor('программирование и "кавычки"');
		const host = makeHost({ showPreview: false, enableFrontmatterProfiles: true });
		(host as any).app = {
			workspace: { getActiveFile: () => ({ path: 'note.md', parent: { path: '' } }) },
			metadataCache: { getFileCache: () => ({ frontmatter: { rutypograph: 'hyphens-only' } }) }
		};
		applyTypography(host, editor, 'full');
		const newText = editor.replaceRange.mock.calls[0][0];
		expect(newText).toContain('\u00AD');
		expect(newText).toContain('"');
	});

	it('профиль по тегу и по папке (fallback)', () => {
		const editor = makeEditor('"x"');
		const host = makeHost({
			showPreview: false,
			enableFrontmatterProfiles: true,
			tagProfilesJson: '{"draft":"soft"}',
			folderProfilesJson: '{"Notes":"soft"}'
		});
		(host as any).app = {
			workspace: { getActiveFile: () => ({ path: 'Notes/n.md', parent: { path: 'Notes' } }) },
			metadataCache: { getFileCache: () => ({ frontmatter: { tags: ['#draft'] }, tags: [] }) }
		};
		expect(() => applyTypography(host, editor, 'full')).not.toThrow();

		// Тегов нет — срабатывает профиль по папке.
		const editor2 = makeEditor('"x"');
		const host2 = makeHost({
			showPreview: false,
			enableFrontmatterProfiles: true,
			folderProfilesJson: '{"Notes":"soft"}'
		});
		(host2 as any).app = {
			workspace: { getActiveFile: () => ({ path: 'Notes/n.md', parent: { path: 'Notes' } }) },
			metadataCache: { getFileCache: () => null }
		};
		expect(() => applyTypography(host2, editor2, 'full')).not.toThrow();
	});

	it('превью: options.recompute пересчитывает статистику', async () => {
		const { PreviewModal } = await import('../src/preview-modal');
		const editor = makeEditor('"x"');
		const host = makeHost({ showPreview: true });
		applyTypography(host, editor, 'full');
		const calls = (PreviewModal as unknown as { mock: { calls: unknown[][] } }).mock.calls;
		const options = calls[calls.length - 1][7] as {
			recompute: (disabled: ReadonlySet<string>) => { text: string; stats: unknown[] };
		};
		const result = options.recompute(new Set(['ellipsis']));
		expect(result).toHaveProperty('text');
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
		expect(Notice.instances.some(n => n.message === t('notices.noSymbols'))).toBe(true);
	});

	it('HTML-сущности тоже удаляются', () => {
		const editor = makeEditor('a&nbsp;b&shy;c');
		const host = makeHost();
		removeAllTypography(host, editor);
		const newText = editor.replaceRange.mock.calls[0][0];
		expect(newText).toBe('a bc');
	});
});
