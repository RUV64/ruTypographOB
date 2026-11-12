import { describe, it, expect } from 'vitest';
import {
	convertEllipsis,
	fixPunctuation,
	convertArrows,
	convertMathSymbols,
	convertCopyright
} from '../../src/transforms/symbols';
import { run } from '../_helpers';

describe('convertEllipsis', () => {
	it('заменяет три точки на многоточие', () => {
		expect(run(convertEllipsis, 'Подожди...')).toEqual({ text: 'Подожди…', count: 1 });
	});

	it('заменяет 4+ точек одной …', () => {
		expect(run(convertEllipsis, '....')).toEqual({ text: '…', count: 1 });
	});

	it('не трогает две точки', () => {
		expect(run(convertEllipsis, '..')).toEqual({ text: '..', count: 0 });
	});

	it('не трогает уже готовое …', () => {
		expect(run(convertEllipsis, 'Подожди…')).toEqual({ text: 'Подожди…', count: 0 });
	});

	it('несколько многоточий — все заменены', () => {
		expect(run(convertEllipsis, '... и ...')).toEqual({ text: '… и …', count: 2 });
	});
});

describe('fixPunctuation', () => {
	it('схлопывает ??? → ?', () => {
		expect(run(fixPunctuation, 'Что???').text).toBe('Что?');
	});
	it('схлопывает !!! → !', () => {
		expect(run(fixPunctuation, 'Ура!!!').text).toBe('Ура!');
	});
	it('схлопывает ,,, → ,', () => {
		expect(run(fixPunctuation, 'a,,,b').text).toBe('a,b');
	});
	it('!? → ?! (стандарт)', () => {
		expect(run(fixPunctuation, 'Правда!?').text).toBe('Правда?!');
	});
	it('!!!? сначала схлопывает, потом меняет порядок', () => {
		expect(run(fixPunctuation, 'Что!!!?').text).toBe('Что?!');
	});
	it('не трогает одиночные знаки', () => {
		expect(run(fixPunctuation, 'Привет! Как дела?').count).toBe(0);
	});
	it('count — число сработавших правил, не замен', () => {
		// '!!!' и '???' — два разных правила сработали → count = 2
		const r = run(fixPunctuation, '!!! ???');
		expect(r.count).toBe(2);
	});
});

describe('convertArrows', () => {
	it.each([
		['->', '→'],
		['=>', '⇒'],
		['<-', '←'],
		['-->', '⟶'],
		['<->', '↔'],
		['<=>', '⇔']
	])('%s → %s', (from, to) => {
		expect(run(convertArrows, from).text).toBe(to);
	});

	it('длинные раньше коротких: --> не превращается в -→', () => {
		expect(run(convertArrows, 'a --> b').text).toBe('a ⟶ b');
	});
	it('<=> обрабатывается как ⇔, не как ≤>', () => {
		expect(run(convertArrows, 'a <=> b').text).toBe('a ⇔ b');
	});
	it('count — общее число замен', () => {
		expect(run(convertArrows, '-> и =>').count).toBe(2);
	});
});

describe('convertMathSymbols', () => {
	it.each([
		['!=', '≠'],
		['<=', '≤'],
		['>=', '≥'],
		['+-', '±']
	])('%s → %s', (from, to) => {
		expect(run(convertMathSymbols, `a ${from} b`).text).toBe(`a ${to} b`);
	});

	it('<= не путается со стрелкой <=>', () => {
		// convertMathSymbols не должен трогать <=> — его обработал convertArrows раньше
		// Но изолированно: '<=>' → '≤>' — да, это ожидаемо, если convertArrows выключен
		expect(run(convertMathSymbols, '<=>').text).toBe('≤>');
	});
});

describe('convertCopyright', () => {
	it.each([
		['(c)', '©'],
		['(C)', '©'],
		['(tm)', '™'],
		['(TM)', '™'],
		['(r)', '®'],
		['(R)', '®']
	])('%s → %s', (from, to) => {
		expect(run(convertCopyright, from).text).toBe(to);
	});

	it('(c) 2024 → © 2024', () => {
		expect(run(convertCopyright, '(c) 2024').text).toBe('© 2024');
	});

	it('не трогает (x)', () => {
		expect(run(convertCopyright, '(x)').count).toBe(0);
	});
});
