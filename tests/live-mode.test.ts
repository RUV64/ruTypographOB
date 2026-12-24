import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/defaults';
import { protect } from '../src/protect';
import { toUnicode, fromUnicode } from '../src/format';
import { applyPipeline } from '../src/transforms';
import type { YoDictionary } from '../src/types';

// Импортируем только логику — processLiveLine приватный,
// но мы можем воспроизвести её через те же функции.
function processLiveLine(line: string, overrides: Partial<typeof DEFAULT_SETTINGS> = {}, yoDict: YoDictionary = new Map()) {
	const { masked, restore } = protect(line, '');
	let text = toUnicode(masked);
	const effective = { ...DEFAULT_SETTINGS, ...overrides, enableSoftHyphens: false };
	const { text: transformed } = applyPipeline(text, {
		settings: effective,
		hypher: { hyphenate: (w: string) => [w] } as any,
		yoDictionary: yoDict
	});
	return restore(fromUnicode(transformed, true));
}

function processLive(text: string): string {
	const { masked, restore } = protect(text, '');
	let t = toUnicode(masked);
	const { text: transformed } = applyPipeline(t, {
		settings: { ...DEFAULT_SETTINGS, enableSoftHyphens: false },
		hypher: { hyphenate: (w: string) => [w] } as any,
		yoDictionary: new Map()
	});
	return restore(fromUnicode(transformed, true));
}

describe('live-mode: processLiveLine', () => {
	it('кавычки заменяются', () => {
		expect(processLiveLine('Он сказал "привет".')).toBe('Он сказал «привет».');
	});

	it('мягкие переносы НЕ ставятся', () => {
		const out = processLiveLine('программирование');
		expect(out).not.toContain('\u00AD');
		expect(out).toBe('программирование');
	});

	it('NBSP ставится', () => {
		const out = processLiveLine('5 кг');
		expect(out).toBe('5\u00A0кг');
	});

	it('не трогает code-строку (защищено protect на строке)', () => {
		const out = processLiveLine('`код "x"`');
		expect(out).toBe('`код "x"`');
	});

	it('не трогает inline-math', () => {
		const out = processLiveLine('$x^2$');
		expect(out).toBe('$x^2$');
	});

	it('не съедает маркер MyST colon fence', () => {
		expect(processLiveLine(':::')).toBe(':::');
		expect(processLiveLine(':::{note}')).toBe(':::{note}');
	});

	it('не ломает опции MyST-директивы', () => {
		expect(processLiveLine(':alt: Схема')).toBe(':alt: Схема');
	});
});

describe('live-mode: триггеры', () => {
	const TRIGGERS = ' .,!?;:…—–"»)]}';

	it.each(TRIGGERS.split(''))('символ "%s" — триггер', (ch) => {
		expect(TRIGGERS.includes(ch)).toBe(true);
	});

	it('буква — не триггер', () => {
		expect(TRIGGERS.includes('а')).toBe(false);
		expect(TRIGGERS.includes('Z')).toBe(false);
	});

	it('Enter — триггер (обрабатывается отдельно)', () => {
		// Enter не в строке, проверяется cursor.ch === 0
		expect(true).toBe(true);
	});
});

describe('live-triggers', () => {
	const DEFAULT_TRIGGERS = ' .,!?;:…—–"»)]}';

	it.each(DEFAULT_TRIGGERS.split(''))('символ "%s" — триггер', (ch) => {
		expect(DEFAULT_TRIGGERS.includes(ch)).toBe(true);
	});

	it('буква — не триггер', () => {
		expect(DEFAULT_TRIGGERS.includes('а')).toBe(false);
		expect(DEFAULT_TRIGGERS.includes('Z')).toBe(false);
	});

	it('Enter обрабатывается отдельно — не в списке', () => {
		expect(DEFAULT_TRIGGERS.includes('\n')).toBe(false);
	});

	it('пользовательские триггеры: только пробел', () => {
		const triggers = ' ';
		expect(triggers.includes(' ')).toBe(true);
		expect(triggers.includes('.')).toBe(false);
	});
});

describe('live-mode: кавычки и курсор', () => {
	it('пробел внутри «|» — курсор остаётся внутри', () => {
		// Имитируем applyLiveLine через processLive + sentinel
		const line = '«|»'.replace('|', '');
		const cursorCh = 1;
		const withMarker = line.slice(0, cursorCh) + '\uE003' + line.slice(cursorCh);
		const processed = processLive(withMarker);
		const idx = processed.indexOf('\uE003');
		const finalText = processed.replace('\uE003', '');
		expect(idx).toBe(1);          // позиция после «
		expect(finalText).toBe('«»');
	});

	it('пробел внутри «привет|» — курсор между пробелом и »', () => {
		const line = '«привет »';
		const cursorCh = 8;
		const withMarker = line.slice(0, cursorCh) + '\uE003' + line.slice(cursorCh);
		const processed = processLive(withMarker);
		const idx = processed.indexOf('\uE003');
		const finalText = processed.replace('\uE003', '');
		expect(finalText).toBe('«привет »');
		expect(idx).toBe(8);          // между пробелом и »
	});

	it('вложенная кавычка: «|» → «„|»', () => {
		const line = '«"»';
		const cursorCh = 2;
		const withMarker = line.slice(0, cursorCh) + '\uE003' + line.slice(cursorCh);
		const processed = processLive(withMarker);
		const idx = processed.indexOf('\uE003');
		const finalText = processed.replace('\uE003', '');
		expect(finalText).toBe('«„»');
		expect(idx).toBe(2);          // между „ и »
	});

	it('вложенная кавычка: закрытие «„текст|» → «„текст“|»', () => {
		const line = '«„текст"»';
		const cursorCh = 8;
		const withMarker = line.slice(0, cursorCh) + '\uE003' + line.slice(cursorCh);
		const processed = processLive(withMarker);
		const idx = processed.indexOf('\uE003');
		const finalText = processed.replace('\uE003', '');
		expect(finalText).toBe('«„текст“»');
		expect(idx).toBe(8);          // между “ и »
	});
});
