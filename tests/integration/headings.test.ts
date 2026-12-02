import { describe, it, expect, vi, beforeEach } from 'vitest';
import { applyTypography, type TypographerHost } from '../../src/typography';
import { processTypographText } from '../../src/core/processor';
import { DEFAULT_SETTINGS } from '../../src/defaults';
import { createHypher } from '../../src/hyphenator';
import { Notice } from '../../tests/_mocks/obsidian';
import { setLocale } from '../../src/i18n';

vi.mock('../../src/preview-modal', () => ({
	PreviewModal: vi.fn().mockImplementation(function (_a, _o, _r, _s, _sel, onApply, onDisable) {
		return { open: () => { onDisable?.(); onApply(); } };
	})
}));
vi.mock('../../src/confirm-modal', () => ({
	ConfirmModal: vi.fn().mockImplementation(function (_a, _t, _m, _ok, _cancel, onConfirm) {
		return { open: () => onConfirm() };
	})
}));

const hypher = createHypher();
const SHY = '\u00AD';

function makeEditor(text: string, selection = '') {
	let value = text;
	return {
		getValue: () => value,
		getSelection: () => selection,
		replaceSelection: vi.fn((s: string) => { selection = s; }),
		getCursor: () => ({ line: 0, ch: 0 }),
		setCursor: vi.fn(),
		lineCount: () => value.split('\n').length,
		getLine: (n: number) => value.split('\n')[n] ?? '',
		replaceRange: vi.fn((s: string) => { value = s; })
	} as any;
}

function host(overrides: Record<string, unknown> = {}): TypographerHost {
	return {
		app: {} as any,
		settings: { ...DEFAULT_SETTINGS, showPreview: false, ...overrides } as any,
		hypher,
		yoDictionary: new Map(),
		yoStatus: { loaded: false, count: 0, path: '', error: null },
		saveSettings: vi.fn().mockResolvedValue(undefined)
	} as any;
}

function process(text: string, overrides: Record<string, unknown> = {}, options = {}) {
	return processTypographText(
		text,
		{ settings: { ...DEFAULT_SETTINGS, ...overrides } as any, hypher, yoDictionary: new Map() },
		options
	);
}

beforeEach(() => {
	Notice.clear();
	setLocale('ru');
});

describe('опция «Не переносить слова в заголовках» в командах', () => {
	it('hyphens-only: заголовок без SHY, абзац с SHY', () => {
		const editor = makeEditor('# программирование\n\nпрограммирование');
		applyTypography(host({ enableNoHyphensInHeadings: true }), editor, 'hyphens-only');
		const out = editor.replaceRange.mock.calls[0][0] as string;
		expect(out.split('\n')[0]).toBe('# программирование');
		expect(out.split('\n')[2]).toContain(SHY);
	});

	it('hyphens-only: удаляет уже стоящий SHY, даже если режим форсирует переносы', () => {
		const editor = makeEditor(`# про${SHY}граммирование`);
		applyTypography(host({ enableNoHyphensInHeadings: true, enableSoftHyphens: false }), editor, 'hyphens-only');
		const out = editor.replaceRange.mock.calls[0][0] as string;
		expect(out).toBe('# программирование');
	});

	it('full: убирает SHY из заголовка и расставляет в абзаце', () => {
		const editor = makeEditor(`# про${SHY}граммирование\n\nпрограммирование`);
		applyTypography(host({ enableNoHyphensInHeadings: true }), editor, 'full');
		const out = editor.replaceRange.mock.calls[0][0] as string;
		expect(out.split('\n')[0]).toBe('# программирование');
		expect(out.split('\n')[2]).toContain(SHY);
	});

	it('typography-only: очищает уже стоящий SHY в заголовке', () => {
		const editor = makeEditor(`# про${SHY}граммирование`);
		applyTypography(host({ enableNoHyphensInHeadings: true }), editor, 'typography-only');
		const out = editor.replaceRange.mock.calls[0][0] as string;
		expect(out).toBe('# программирование');
	});

	it('без опции поведение прежнее: переносы ставятся и в заголовке', () => {
		const editor = makeEditor('# программирование');
		applyTypography(host(), editor, 'hyphens-only');
		const out = editor.replaceRange.mock.calls[0][0] as string;
		expect(out).toContain(SHY);
	});
});

describe('граничные случаи обработки заголовков', () => {
	it('с выключенной опцией SHY в заголовке остаётся', () => {
		const input = `## про${SHY}граммирование`;
		expect(process(input).text).toBe(input);
	});

	it('live (skipHyphens) тоже убирает SHY в заголовке', () => {
		const out = process(`# про${SHY}граммирование`, { enableNoHyphensInHeadings: true }, { skipHyphens: true }).text;
		expect(out).toBe('# программирование');
	});

	it('HTML-формат: &shy; в заголовке исчезает, в абзаце остаётся сущностью', () => {
		const out = process(
			`# про${SHY}граммирование\n\nпро${SHY}граммирование`,
			{ enableNoHyphensInHeadings: true, useUnicodeEntities: false }
		).text;
		expect(out.startsWith('# программирование\n')).toBe(true);
		expect(out).toContain('&shy;');
	});

	it('setext h2: перенос убран из заголовка, но поставлен в абзаце', () => {
		const out = process(
			`Про${SHY}граммирование\n---\n\nпрограммирование`,
			{ enableNoHyphensInHeadings: true }
		).text;
		expect(out.split('\n')[0]).toBe('Программирование');
		expect(out.split('\n')[3]).toContain(SHY);
	});

	it('setext h1 с подчёркиванием === обрабатывается так же', () => {
		const out = process(`Заг${SHY}оловок\n===`, { enableNoHyphensInHeadings: true }).text;
		expect(out).toBe('Заголовок\n===');
	});

	it('код внутри заголовка защищён: SHY в нём сохраняется', () => {
		const out = process('# программирование с `к\u00ADод`', { enableNoHyphensInHeadings: true }).text;
		expect(out).toBe('# программирование с `к\u00ADод`');
	});

	it('тег #тег не принимается за заголовок', () => {
		const input = `#те${SHY}г`;
		expect(process(input, { enableNoHyphensInHeadings: true }).text).toBe(input);
	});

	it('идемпотентность: повторный проход ничего не меняет', () => {
		const once = process('# программирование', { enableNoHyphensInHeadings: true }).text;
		const twice = process(once, { enableNoHyphensInHeadings: true }).text;
		expect(twice).toBe(once);
	});
});
