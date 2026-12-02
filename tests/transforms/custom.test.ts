import { describe, it, expect, vi } from 'vitest';
import { applyCustomReplacements } from '../../src/transforms/custom';
import { settings } from '../_helpers';
import { Notice } from '../_mocks/obsidian';

describe('applyCustomReplacements', () => {
	const runC = (text: string, rules: string) =>
		applyCustomReplacements(text, {
			settings: settings({ customReplacements: rules }),
			hypher: null as any,
			yoDictionary: new Map()
		});

	it('plain: слово1|слово2', () => {
		expect(runC('слово1', 'слово1|слово2').text).toBe('слово2');
	});
    it('regex с \\b — не работает для кириллицы (ограничение JS)', () => {
	    expect(runC('т.е.', '/\\bт\\.е\\.\\b/gi|то есть').text).toBe('т.е.');
    });

    it('regex без \\b — работает для кириллицы', () => {
	    expect(runC('т.е.', '/т\\.е\\./gi|то есть').text).toBe('то есть');
    });

    it('regex с lookaround — работает для кириллицы', () => {
	    expect(runC('т.е.', '/(?<![а-яё])т\\.е\\.(?![а-яё])/gi|то есть').text).toBe('то есть');
    });
	it('комментарии # игнорируются', () => {
		expect(runC('a', '# комментарий\na|b').text).toBe('b');
	});
	it('некорректная регулярка → Notice + без изменений', () => {
		Notice.clear();
		const r = runC('a', '/(/g|b');
		expect(r.text).toBe('a');
		expect(Notice.instances.length).toBeGreaterThan(0);
	});
    it('некорректная регулярка — console.error вызван', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
        runC('a', '/(/g|b');
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
    });
	it('plain-режим: экранирование спецсимволов', () => {
		expect(runC('a.b', 'a.b|x').text).toBe('x');
	});
	it('count = 1 при изменении, 0 иначе', () => {
		expect(runC('a', 'a|b').count).toBe(1);
		expect(runC('a', 'b|c').count).toBe(0);
	});
});
