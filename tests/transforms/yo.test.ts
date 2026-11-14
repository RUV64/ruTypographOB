import { describe, it, expect } from 'vitest';
import { applyYo } from '../../src/transforms/yo';
import { settings } from '../_helpers';

const base = (customDict = '', yoDict: Record<string, string> = { 'елка': 'ёлка', 'все': 'всё' }) =>
	applyYo('', {
		settings: settings({ customReplacements: customDict }),
		hypher: null as any,
		yoDictionary: yoDict
	});

describe('applyYo', () => {
	it('елка → ёлка', () => {
		const r = applyYo('елка растёт', { settings: settings(), hypher: null as any, yoDictionary: { 'елка': 'ёлка' } });
		expect(r.text).toBe('ёлка растёт');
	});
	it('Все → Всё (регистр сохраняется)', () => {
		const r = applyYo('Все пришли', { settings: settings(), hypher: null as any, yoDictionary: { 'все': 'всё' } });
		expect(r.text).toBe('Всё пришли');
	});
	it('внутри слова — не трогает', () => {
		const r = applyYo('еловая', { settings: settings(), hypher: null as any, yoDictionary: { 'елка': 'ёлка' } });
		expect(r.count).toBe(0);
	});
	it('customReplacements: ё-слово без | → добавляется в словарь', () => {
		const r = applyYo('ёжик', {
			settings: settings({ customReplacements: 'ёжик' }),
			hypher: null as any,
			yoDictionary: {}
		});
		// ёжик → ключ 'ежик' в dict, но ищем 'ёжик' в тексте — уже с ё, не меняется
		expect(r.text).toBe('ёжик');
	});
	it('customReplacements: ежик + ёжик', () => {
		const r = applyYo('ежик', {
			settings: settings({ customReplacements: 'ёжик' }),
			hypher: null as any,
			yoDictionary: {}
		});
		expect(r.text).toBe('ёжик');
	});
    it('регистр: «Елка» → «Ёлка»', () => {
        const r = applyYo('Елка', {
            settings: settings(),
            hypher: null as any,
            yoDictionary: { 'елка': 'ёлка' }
        });
        expect(r.text).toBe('Ёлка');
    });

    it('customReplacements: ё-слово без | добавляется в словарь', () => {
        const r = applyYo('ежик', {
            settings: settings({ customReplacements: 'ёжик' }),
            hypher: null as any,
            yoDictionary: {}
        });
        expect(r.text).toBe('ёжик');
    });

    it('регистр: «Елка» → «Ёлка»', () => {
	    const r = applyYo('Елка', {
		    settings: settings(),
		    hypher: null as any,
		    yoDictionary: { 'елка': 'ёлка' }
	    });
	    expect(r.text).toBe('Ёлка');
    });

    it('customReplacements: ё-слово без | добавляется в словарь', () => {
	    const r = applyYo('ежик', {
		    settings: settings({ customReplacements: 'ёжик' }),
		    hypher: null as any,
		    yoDictionary: {}
	    });
	    expect(r.text).toBe('ёжик');
    });

});
