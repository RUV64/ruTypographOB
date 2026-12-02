import { describe, it, expect, beforeAll } from 'vitest';
import type { Hypher } from '../src/vendor/hypher';
import { createHypher } from '../src/hyphenator';
import { addSoftHyphens } from '../src/transforms/hyphens';
import { settings } from './_helpers';

const SHY = '\u00AD';
let hypher: Hypher;

beforeAll(() => {
	hypher = createHypher();
});

const ctx = (minWordLength = 5) => ({
	settings: settings({ enableSoftHyphens: true, minWordLength }),
	hypher,
	yoDictionary: new Map()
});

describe('real Hypher — createHypher', () => {
	it('создаётся без ошибок', () => {
		expect(hypher).toBeDefined();
		expect(typeof hypher.hyphenate).toBe('function');
	});

	it('hyphenate возвращает массив', () => {
		const parts = hypher.hyphenate('программирование');
		expect(Array.isArray(parts)).toBe(true);
	});

	it('склейка слогов = исходное слово', () => {
		const words = [
			'программирование', 'документирование', 'конфигурация',
			'архитектура', 'разработка', 'тестирование',
			'производительность', 'безопасность', 'интернационализация'
		];
		for (const word of words) {
			const parts = hypher.hyphenate(word);
			expect(parts.join('')).toBe(word);
		}
	});

	it('короткое слово — один слог', () => {
		expect(hypher.hyphenate('дом').length).toBe(1);
		expect(hypher.hyphenate('кот').length).toBe(1);
	});

	it('длинное слово — несколько слогов', () => {
		const parts = hypher.hyphenate('программирование');
		expect(parts.length).toBeGreaterThan(1);
	});

	it('несколько слогов для типичных длинных слов', () => {
		const expectations: Array<[string, number]> = [
			['программирование', 3],   // минимум
			['документирование', 3],
			['архитектура', 2],
			['тестирование', 2]
		];
		for (const [word, min] of expectations) {
			expect(hypher.hyphenate(word).length).toBeGreaterThanOrEqual(min);
		}
	});

	it('регистр не влияет на число слогов', () => {
		const lower = hypher.hyphenate('программирование').length;
		const upper = hypher.hyphenate('Программирование').length;
		const mixed = hypher.hyphenate('ПрОгРаМмИрОвАнИе').length;
		expect(upper).toBe(lower);
		expect(mixed).toBe(lower);
	});

	it('кириллица обрабатывается, латиница — минимально', () => {
		const ru = hypher.hyphenate('программирование').length;
		const en = hypher.hyphenate('programming').length;
		// Hypher настроен на русский — латиница может не переноситься
		// или переноситься по минимальным правилам
		expect(ru).toBeGreaterThan(1);
		expect(en).toBeGreaterThanOrEqual(1);
	});

	it('цифры и спецсимволы — один слог', () => {
		expect(hypher.hyphenate('12345').length).toBe(1);
		expect(hypher.hyphenate('...').length).toBe(1);
	});
});

describe('real Hypher — addSoftHyphens', () => {
	it('простое слово получает SHY', () => {
		const r = addSoftHyphens('программирование', ctx(5));
		expect(r.text).toContain(SHY);
		expect(r.text.replace(/\u00AD/g, '')).toBe('программирование');
	});

	it('короткое слово не трогается', () => {
		const r = addSoftHyphens('дом', ctx(5));
		expect(r.count).toBe(0);
		expect(r.text).toBe('дом');
	});

	it('minWordLength=7 — «привет» (6) не трогается', () => {
		const r = addSoftHyphens('привет', ctx(7));
		expect(r.count).toBe(0);
	});

	it('minWordLength=3 — «привет» трогается', () => {
		const r = addSoftHyphens('привет', ctx(3));
		expect(r.count).toBe(1);
		expect(r.text).toContain(SHY);
	});

	it('составное с дефисом — каждая часть отдельно', () => {
		const r = addSoftHyphens('какой-нибудь', ctx(3));
		// Каждая часть получает SHY, дефис сохраняется
		expect(r.text).toContain('-');
		expect(r.text.replace(/\u00AD/g, '')).toBe('какой-нибудь');
	});

	it('идемпотентность на реальном Hypher', () => {
		const words = [
			'программирование', 'документирование', 'конфигурация',
			'архитектура', 'разработка', 'тестирование'
		];
		for (const word of words) {
			const once = addSoftHyphens(word, ctx(5));
			const twice = addSoftHyphens(once.text, ctx(5));
			expect(twice.text).toBe(once.text);
			expect(twice.count).toBe(0);
		}
	});

	it('SHY не ставится в начале или конце слова', () => {
		const r = addSoftHyphens('программирование', ctx(5));
		expect(r.text.startsWith(SHY)).toBe(false);
		expect(r.text.endsWith(SHY)).toBe(false);
	});

	it('текст с несколькими словами — SHY в каждом длинном', () => {
		const text = 'программирование и документирование';
		const r = addSoftHyphens(text, ctx(5));
		const shyCount = (r.text.match(/\u00AD/g) ?? []).length;
		expect(shyCount).toBeGreaterThanOrEqual(4); // минимум по 2 на слово
	});

	it('не трогает латиницу (если Hypher не русский для латиницы)', () => {
		const r = addSoftHyphens('programming', ctx(5));
		// Hypher может вставить SHY или нет — важно, что текст не искажён
		expect(r.text.replace(/\u00AD/g, '')).toBe('programming');
	});

	it('не падает на смешанном тексте', () => {
		expect(() =>
			addSoftHyphens('Привет, world! 12345 программирование', ctx(5))
		).not.toThrow();
	});

	it('пунктуация не ломается', () => {
		const text = 'программирование, тестирование; архитектура.';
		const r = addSoftHyphens(text, ctx(5));
		expect(r.text.replace(/\u00AD/g, '')).toBe(text);
	});
});
