import { describe, it, expect } from 'vitest';
import { addSoftHyphens } from '../../src/transforms/hyphens';
import { fakeHypher, SHY } from '../_helpers';
import { settings } from '../_helpers';

describe('addSoftHyphens', () => {
	const hypher = fakeHypher({
		'программирование': ['про', 'грам', 'ми', 'ро', 'ва', 'ние'],
		'документирование': ['до', 'ку', 'мен', 'ти', 'ро', 'ва', 'ние'],
		'какой': ['ка', 'кой'],
		'то': ['то']
	});

	const runH = (text: string, minLen = 5) =>
		addSoftHyphens(text, { settings: settings({ minWordLength: minLen }), hypher, yoDictionary: new Map() });

	it('вставляет SHY между слогами', () => {
		const r = runH('программирование');
		expect(r.text).toBe(`про${SHY}грам${SHY}ми${SHY}ро${SHY}ва${SHY}ние`);
		expect(r.count).toBe(1);
	});

	it('идемпотентность: уже с SHY — не трогает', () => {
		const input = `про${SHY}грам${SHY}ми`;
		expect(runH(input).count).toBe(0);
	});

	it('короткие слова (< minWordLength) — не трогает', () => {
		expect(runH('дом').count).toBe(0);
	});

	it('minWordLength=7 — «какой» (5) не трогает', () => {
		expect(runH('какой', 7).count).toBe(0);
	});

	it('составное с дефисом — каждая часть отдельно', () => {
		const r = runH('какой-то');
		expect(r.text).toBe(`ка${SHY}кой-то`);
	});

	it('Hypher вернул 1 слог — не трогает', () => {
		const h = fakeHypher({ 'слово': ['слово'] });
		const r = addSoftHyphens('слово', { settings: settings(), hypher: h, yoDictionary: new Map() });
		expect(r.count).toBe(0);
	});

	it('несколько слов — count по числу изменённых', () => {
		const r = runH('программирование и документирование');
		expect(r.count).toBe(2);
	});

	it('с опцией «без переносов в заголовках» h1 не трогается', () => {
		const r = addSoftHyphens('# программирование', {
			settings: settings({ enableNoHyphensInHeadings: true }), hypher, yoDictionary: new Map()
		});
		expect(r.text).toBe('# программирование');
		expect(r.count).toBe(0);
	});

	it('без опции заголовок переносится как обычный текст', () => {
		expect(runH('## программирование').text).toContain(SHY);
	});

	it('опция не влияет на обычный абзац', () => {
		const r = addSoftHyphens('программирование', {
			settings: settings({ enableNoHyphensInHeadings: true }), hypher, yoDictionary: new Map()
		});
		expect(r.text).toContain(SHY);
		expect(r.count).toBe(1);
	});
});

describe('addSoftHyphens: исключения (§2)', () => {
	const hypher = fakeHypher({
		'программирование': ['про', 'грам', 'ми', 'ро', 'ва', 'ние'],
		'какой': ['ка', 'кой'],
		'то': ['то']
	});

	it('слово из списка исключений не переносится', () => {
		const r = addSoftHyphens('программирование', {
			settings: settings({ hyphenExceptions: 'программирование, тест' }),
			hypher, yoDictionary: new Map()
		});
		expect(r.text).toBe('программирование');
		expect(r.count).toBe(0);
	});

	it('исключение для части составного слова', () => {
		const r = addSoftHyphens('какой-то', {
			settings: settings({ hyphenExceptions: 'какой' }),
			hypher, yoDictionary: new Map()
		});
		expect(r.text).toBe('какой-то');
		expect(r.count).toBe(0);
	});

	it('без исключений слово переносится', () => {
		const r = addSoftHyphens('программирование', {
			settings: settings({ hyphenExceptions: '' }),
			hypher, yoDictionary: new Map()
		});
		expect(r.count).toBe(1);
	});
});
