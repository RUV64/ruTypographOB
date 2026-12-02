import { describe, it, expect } from 'vitest';
import { applyYo } from '../../src/transforms/yo';
import { addSoftHyphens } from '../../src/transforms/hyphens';
import { createHypher } from '../../src/hyphenator';
import { settings, SHY, NBSP } from '../_helpers';
import type { YoDictionary } from '../../src/types';

describe('applyYo', () => {
	it('елка → ёлка', () => {
		const r = applyYo('елка растёт', { settings: settings(), hypher: null as any, yoDictionary: new Map([['елка', 'ёлка']]) });
		expect(r.text).toBe('ёлка растёт');
	});
	it('Все → Всё (регистр сохраняется)', () => {
		const r = applyYo('Все пришли', { settings: settings(), hypher: null as any, yoDictionary: new Map([['все', 'всё']]) });
		expect(r.text).toBe('Всё пришли');
	});
	it('внутри слова — не трогает', () => {
		const r = applyYo('еловая', { settings: settings(), hypher: null as any, yoDictionary: new Map([['елка', 'ёлка']]) });
		expect(r.count).toBe(0);
	});
	it('customReplacements: ё-слово без | → добавляется в словарь', () => {
		const r = applyYo('ёжик', {
			settings: settings({ customReplacements: 'ёжик' }),
			hypher: null as any,
			yoDictionary: new Map()
		});
		// ёжик → ключ 'ежик' в dict, но ищем 'ёжик' в тексте — уже с ё, не меняется
		expect(r.text).toBe('ёжик');
	});
	it('customReplacements: ежик + ёжик', () => {
		const r = applyYo('ежик', {
			settings: settings({ customReplacements: 'ёжик' }),
			hypher: null as any,
			yoDictionary: new Map()
		});
		expect(r.text).toBe('ёжик');
	});
    it('регистр: «Елка» → «Ёлка»', () => {
        const r = applyYo('Елка', {
            settings: settings(),
            hypher: null as any,
            yoDictionary: new Map([['елка', 'ёлка']])
        });
        expect(r.text).toBe('Ёлка');
    });

    it('customReplacements: ё-слово без | добавляется в словарь', () => {
        const r = applyYo('ежик', {
            settings: settings({ customReplacements: 'ёжик' }),
            hypher: null as any,
            yoDictionary: new Map()
        });
        expect(r.text).toBe('ёжик');
    });

    it('регистр: «Елка» → «Ёлка»', () => {
	    const r = applyYo('Елка', {
		    settings: settings(),
		    hypher: null as any,
		    yoDictionary: new Map([['елка', 'ёлка']])
	    });
	    expect(r.text).toBe('Ёлка');
    });

    it('customReplacements: ё-слово без | добавляется в словарь', () => {
	    const r = applyYo('ежик', {
		    settings: settings({ customReplacements: 'ёжик' }),
		    hypher: null as any,
		    yoDictionary: new Map()
	    });
	    expect(r.text).toBe('ёжик');
    });

});

describe('applyYo: невидимые символы и неразрывные пробелы', () => {
	const ctx = (dict: YoDictionary, customReplacements = '') => ({
		settings: settings({ customReplacements }),
		hypher: null as any,
		yoDictionary: dict
	});

	it('SHY внутри слова не делает часть слова отдельным словом', () => {
		const r = applyYo(`тер${SHY}мин`, ctx(new Map([['тер', 'тёр']])));
		expect(r.count).toBe(0);
		expect(r.text).toBe(`тер${SHY}мин`);
	});

	it('SHY внутри слова не мешает замене всего слова и сохраняется', () => {
		const r = applyYo(`бе${SHY}ре${SHY}за`, ctx(new Map([['береза', 'берёза']])));
		expect(r.text).toBe(`бе${SHY}рё${SHY}за`);
	});

	it('SHY на конце слова сохраняется', () => {
		const r = applyYo(`актер${SHY}`, ctx(new Map([['актер', 'актёр']])));
		expect(r.text).toBe(`актёр${SHY}`);
	});

	it('ZWSP и комбинирующий знак не разрывают слово', () => {
		expect(applyYo('тер\u200Bмин', ctx(new Map([['тер', 'тёр']]))).text).toBe('тер\u200Bмин');
		expect(applyYo('тер\u0301мин', ctx(new Map([['тер', 'тёр']]))).text).toBe('тер\u0301мин');
	});

	it('буква вне базового диапазона не считается границей слова', () => {
		expect(applyYo('ітер', ctx(new Map([['тер', 'тёр']]))).text).toBe('ітер');
	});

	it('NBSP в ключе фразы совпадает с обычным пробелом', () => {
		const r = applyYo(`все${NBSP}же`, ctx(new Map([['все же', 'всё же']])));
		expect(r.text).toBe(`всё${NBSP}же`);
		expect(r.count).toBe(1);
	});

	it('узкий NBSP тоже считается пробелом в ключе фразы', () => {
		const r = applyYo('все\u202Fже', ctx(new Map([['все же', 'всё же']])));
		expect(r.text).toBe('всё\u202Fже');
	});

	it('customReplacements с фразой работают через NBSP', () => {
		const r = applyYo(`все${NBSP}же`, ctx(new Map(), 'всё же'));
		expect(r.text).toBe(`всё${NBSP}же`);
	});

	it('регистр меняется только у первой буквы: «ЕЛКА» → «Ёлка»', () => {
		expect(applyYo('ЕЛКА', ctx(new Map([['елка', 'ёлка']]))).text).toBe('Ёлка');
	});

	it('кэш индекса учитывает изменение customReplacements', () => {
		const dict = new Map<string, string>();
		expect(applyYo('ежик', ctx(dict, 'ёжик')).text).toBe('ёжик');
		expect(applyYo('елка', ctx(dict, 'ёлка')).text).toBe('ёлка');
		expect(applyYo('ежик', ctx(dict, 'ёжик')).text).toBe('ёжик');
	});

	it('полный путь: реальный Hypher + ёфикатор', () => {
		const c = {
			settings: settings(),
			hypher: createHypher(),
			yoDictionary: new Map([['береза', 'берёза'], ['тер', 'тёр']])
		} as any;

		const term = addSoftHyphens('термин', c).text;
		expect(term).toBe(`тер${SHY}мин`);
		expect(applyYo(term, c).text).toBe(`тер${SHY}мин`);

		const birch = addSoftHyphens('береза', c).text;
		expect(birch).toBe(`бе${SHY}ре${SHY}за`);
		expect(applyYo(birch, c).text).toBe(`бе${SHY}рё${SHY}за`);
	});
});
