import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { protect } from '../src/protect';
import { applyTypography, removeAllTypography, type TypographerHost } from '../src/typography';
import { applyCustomReplacements } from '../src/transforms/custom';
import { convertFractions } from '../src/transforms/fractions';
import { formatNumbers, fixOrdinals } from '../src/transforms/numbers';
import { applyYo } from '../src/transforms/yo';
import { detectLocale, resolveLocale, setLocale, t } from '../src/i18n';
import { Hypher } from '../src/vendor/hypher';
import { DEFAULT_SETTINGS } from '../src/defaults';
import { Notice } from '../tests/_mocks/obsidian';
import { settings } from '../tests/_helpers';

// Мокаем UI-модалки для typography
vi.mock('../src/preview-modal', () => ({
	PreviewModal: vi.fn().mockImplementation(function (_a,_o,_r,_s,_sel,onApply,_onDisable) {
		return { open: () => onApply() };
	})
}));
vi.mock('../src/confirm-modal', () => ({
	ConfirmModal: vi.fn().mockImplementation(function (_a,_t,_m,_ok,_cancel,onConfirm) {
		return { open: () => onConfirm() };
	})
}));

const NBSP = '\u00A0';

function runTransform(transform: any, text: string, overrides: any = {}, yo: any = {}) {
	return transform(text, { settings: settings(overrides), hypher: null as any, yoDictionary: yo });
}

describe('coverage gaps: protect', () => {
	it('A10: пропускает "!" с пустым телом и "! -> ..." без левой части', () => {
		const input = 'hello world';
		const { masked, restore } = protect(input, '!\n!   \n! -> repl\n!   -> repl');
		expect(restore(masked)).toBe(input);
	});

	it('A10: put обрабатывает невалидный вложенный плейсхолдер в значении замены', () => {
		const { masked, restore } = protect('hello', '!hello -> x\uE000999\uE001y');
		expect(masked).toMatch(/\uE000\d+\uE001/);
		expect(restore(masked)).toBe('x\uE000999\uE001y');
	});

	it('restore: оставляет плейсхолдер с невалидным индексом как есть', () => {
		const { masked, restore } = protect('abc', '');
		expect(restore(masked + '\uE000999\uE001')).toBe('abc\uE000999\uE001');
	});
});

describe('coverage gaps: typography', () => {
	beforeEach(() => { Notice.clear(); setLocale('ru'); });

	function makeEditor(text: string, selection = '', throwOnSetCursor = false) {
		const lines = text.split('\n');
		return {
			getValue: () => text,
			getSelection: () => selection,
			replaceSelection: vi.fn(),
			getCursor: () => ({ line: 0, ch: 0 }),
			setCursor: vi.fn(() => { if (throwOnSetCursor) throw new Error('cursor boom'); }),
			lineCount: () => lines.length,
			getLine: (n: number) => lines[n] ?? '',
			replaceRange: vi.fn()
		} as any;
	}

	function host(overrides: any = {}): TypographerHost {
		return {
			app: {} as any,
			settings: { ...DEFAULT_SETTINGS, showPreview: false, enableSoftHyphens: false, ...overrides },
			hypher: { hyphenate: (w: string) => [w] } as any,
			yoDictionary: new Map(),
			yoStatus: { loaded: false, count: 0, path: '', error: null, source: 'none' },
			saveSettings: vi.fn()
		};
	}

	it('applyTypography: игнорирует ошибку setCursor', () => {
		const editor = makeEditor('Он сказал "привет"', '', true);
		applyTypography(host(), editor, 'full');
		expect(editor.replaceRange).toHaveBeenCalled();
		expect(editor.setCursor).toHaveBeenCalled();
	});

	it('removeAllTypography: игнорирует ошибку setCursor', () => {
		const editor = makeEditor('a\u00A0b', '', true);
		removeAllTypography(host(), editor);
		expect(editor.replaceRange).toHaveBeenCalled();
		expect(editor.setCursor).toHaveBeenCalled();
	});
});

describe('coverage gaps: transforms', () => {
	it('custom: пропускает строку без разделителей', () => {
		const r = runTransform(applyCustomReplacements, 'abc', { enableCustomReplacements: true, customReplacements: 'invalid line\nabc|def' });
		expect(r.text).toBe('def');
	});

	it('fractions: преобразует дроби', () => {
		const r = runTransform(convertFractions, '1/2 и 1/10');
		expect(r.text).toBe('½ и ⅒');
		expect(r.count).toBe(2);
	});

	it('numbers: 5+ значное число с десятичной частью', () => {
		const r = runTransform(formatNumbers, '12345,678');
		expect(r.text).toBe(`12${NBSP}345,678`);
	});

	it('numbers: fixOrdinals корректно обрабатывает обычные и уже нормализованные формы', () => {
		const r = runTransform(fixOrdinals, '25-ый 10-ого 5-й');
		expect(r.text).toBe('25-й 10-го 5-й');
	});

	it('yo: игнорирует строки customReplacements с "|" и без "ё"', () => {
		const r = applyYo('елка', {
			settings: settings({ customReplacements: 'foo|bar\nслово' }),
			hypher: null as any,
			yoDictionary: new Map([['елка', 'ёлка']])
		} as any);
		expect(r.text).toBe('ёлка');
	});
});

describe('coverage gaps: i18n', () => {
	const originalNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
	const originalLocalStorage = (globalThis as any).localStorage;

	afterEach(() => {
		if (originalNavigatorDesc) Object.defineProperty(globalThis, 'navigator', originalNavigatorDesc);
		else delete (globalThis as any).navigator;
		(globalThis as any).localStorage = originalLocalStorage;
		setLocale('ru');
	});

	it('detectLocale: при недоступном localStorage использует navigator.language', () => {
		(globalThis as any).localStorage = { getItem: () => { throw new Error('blocked'); } };
		Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'ru-RU' } });
		expect(detectLocale()).toBe('ru');
		Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'be-BY' } });
		expect(detectLocale()).toBe('be');
		Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en-US' } });
		expect(detectLocale()).toBe('en');
	});

	it('detectLocale: при ошибке доступа к navigator возвращает en', () => {
		(globalThis as any).localStorage = { getItem: () => null };
		Object.defineProperty(globalThis, 'navigator', {
			configurable: true,
			get() { throw new Error('nav boom'); }
		});
		expect(detectLocale()).toBe('en');
	});

	it('resolveLocale/t: auto-режим и неизвестный placeholder', () => {
		(globalThis as any).localStorage = { getItem: () => 'en' };
		Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en' } });
		expect(resolveLocale('auto')).toBe('en');
		const s = (t as any)('notices.applied', {});
		expect(s).toContain('{count}');
	});
});

describe('coverage gaps: vendor hypher', () => {
	it('поддерживает строковый формат паттернов (TeX) в bundle и hyphenateText', () => {
		const h = new Hypher({ patterns: { '2': 'а1б' } as any, leftmin: 1, rightmin: 1 });
		expect(Array.isArray(h.hyphenate('аб'))).toBe(true);
		const out = h.hyphenateText('аб абв', 1);
		expect(typeof out).toBe('string');
	});

	it('поддерживает plain-формат, exceptions и короткие слова', () => {
		const h = new Hypher({ 'аб': [0, 1, 0] } as any, {
			leftmin: 1,
			rightmin: 1,
			exceptions: { 'исключение': [2, 5] }
		});
		expect(h.hyphenate('аб').length).toBeGreaterThanOrEqual(1);
		expect(h.hyphenate('исключение')).toEqual(['ис', 'клю', 'чение']);

		const h2 = new Hypher({ 'абвг': [0, 0, 1, 0] } as any, { leftmin: 1, rightmin: 1, exceptions: { 'абвг': [0, 10] } });
		expect(h2.hyphenate('абвг')).toEqual(['абвг']);

		const short = h.hyphenateText('я', 5);
		expect(short).toBe('я');
	});
});
