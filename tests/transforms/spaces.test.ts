import { describe, it, expect } from 'vitest';
import { cleanupSpaces } from '../../src/transforms/spaces';
import { run } from '../_helpers';

describe('cleanupSpaces', () => {
	it('пробел перед пунктуацией — убрать', () => {
		expect(run(cleanupSpaces, 'слово .').text).toBe('слово.');
	});
	it('пробел перед знаками процента и промилле — убрать', () => {
		expect(run(cleanupSpaces, '50 % и 10 ‰').text).toBe('50% и 10‰');
	});
	it('NBSP перед процентом (единица измерения) — сохранить', () => {
		expect(run(cleanupSpaces, '50\u00A0%').text).toBe('50\u00A0%');
	});
	it('пробел после открывающей скобки — убрать', () => {
		expect(run(cleanupSpaces, '( слово').text).toBe('(слово');
	});
	it('пробел перед закрывающей кавычкой — убрать', () => {
		expect(run(cleanupSpaces, '«текст »').text).toBe('«текст»');
	});
	it('двойные пробелы — схлопнуть', () => {
		expect(run(cleanupSpaces, 'слово  слово').text).toBe('слово слово');
	});
	it('отступы в начале строки (markdown-список) — сохранить', () => {
		expect(run(cleanupSpaces, '  - пункт').count).toBe(0);
	});
	it('NBSP — не трогает', () => {
		expect(run(cleanupSpaces, 'a\u00A0\u00A0b').count).toBe(0);
	});
    it('концевые 2 пробела сохраняются (Markdown hard break)', () => {
	    const out = run(cleanupSpaces, 'слово  \nследующая').text;
	    expect(out).toBe('слово  \nследующая');
    });

    it('ведущие 2 пробела сохраняются (отступ/список)', () => {
	    expect(run(cleanupSpaces, '  слово').text).toBe('  слово');
    });

    it('несколько пустых строк сохраняются', () => {
	    expect(run(cleanupSpaces, 'a\n\n\n\nb').text).toBe('a\n\n\n\nb');
    });

});
