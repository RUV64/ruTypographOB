import { describe, it, expect } from 'vitest';
import { run, NBSP, settings, fakeHypher } from '../../tests/_helpers';
import {
	formatNumbers, convertCurrency, fixOrdinals, convertIsoDates,
	joinMillionsNbsp, convertPhones, joinNumberAnyWord, sentenceEndNbsp
} from '../../src/transforms/numbers';
import { cleanupSpaces } from '../../src/transforms/spaces';
import { extendedNbsp } from '../../src/transforms/extended-nbsp';
import { addSoftHyphens } from '../../src/transforms/hyphens';
import { applyYo } from '../../src/transforms/yo';

describe('transforms/numbers', () => {
	it('форматирует числа, валюту, даты и телефоны', () => {
		expect(run(formatNumbers, '3.14 и 2345123 и 2024 год').text).toContain('3,14');
		expect(run(formatNumbers, '3.14 и 2345123 и 2024 год').text).toContain(`2${NBSP}345${NBSP}123`);
		expect(run(convertCurrency, '$100 и 200 руб.').text).toContain(`100${NBSP}$`);
		expect(run(convertCurrency, '$100 и 200 руб.').text).toContain(`200${NBSP}₽`);
		expect(run(fixOrdinals, '25-ый 10-ого').text).toBe('25-й 10-го');
		expect(run(convertIsoDates, '2023-10-25 и 2 Мая').text).toBe('25.10.2023 и 2 мая');
		expect(run(convertPhones, '8 (800) 555-55-50').text).toBe('+7 (800) 555-55-50');
	});

	it('доп. NBSP правила для чисел и конца фразы', () => {
		expect(run(joinMillionsNbsp, '5 млн 10 тыс.').text).toBe(`5${NBSP}млн 10${NBSP}тыс.`);
		expect(run(joinNumberAnyWord, '5 грамм').text).toBe(`5${NBSP}грамм`);
		expect(run(sentenceEndNbsp, 'за 5. Далее').text).toContain(`за${NBSP}5.`);
	});
});

describe('transforms/spaces, extended-nbsp, hyphens, yo', () => {
	it('чистит лишние пробелы, сохраняя markdown-отступы и hard breaks', () => {
		const r = run(cleanupSpaces, 'слово . ( слово )  a  b\n  - item  \nline  ');
		expect(r.text).toContain('слово. (слово) a b');
		expect(r.text).toContain('\n  - item  \n');
		expect(r.text.endsWith('line  ')).toBe(true);
	});

	it('расширенные NBSP и нормализация сокращений', () => {
		const r = run(extendedNbsp, 'А.С. Пушкин § 5 P.S. т. д. в. в. ООО "Ромашка" 10 м2');
		expect(r.text).toContain(`А.С.${NBSP}Пушкин`);
		expect(r.text).toContain(`§${NBSP}5`);
		expect(r.text).toContain(`P.${NBSP}S.`);
		expect(r.text).toContain(`т.${NBSP}д.`);
		expect(r.text).toContain('вв.');
		expect(r.text).toContain(`ООО${NBSP}`);
		expect(r.text).toContain('м²');
	});

	it('мягкие переносы и идемпотентность', () => {
		const hypher = fakeHypher({ 'программирование': ['про', 'грам', 'ми', 'ро', 'ва', 'ние'] });
		const r1 = addSoftHyphens('программирование', { settings: settings(), hypher, yoDictionary: new Map() } as any);
		expect(r1.text).toContain('\u00AD');
		const r2 = addSoftHyphens(r1.text, { settings: settings(), hypher, yoDictionary: new Map() } as any);
		expect(r2.text).toBe(r1.text);
	});

	it('ёфикатор использует словарь и customReplacements, сохраняет регистр', () => {
		const r = applyYo('елка Елка', {
			settings: settings({ customReplacements: 'ёлка' }),
			hypher: null as any,
			yoDictionary: new Map([['елка', 'ёлка']])
		} as any);
		expect(r.text).toBe('ёлка Ёлка');
	});
});
