import { describe, it, expect } from 'vitest';
import {
	formatNumbers,
	convertCurrency,
	fixOrdinals,
	convertIsoDates,
	convertPhones
} from '../../src/transforms/numbers';
import { run, NBSP } from '../_helpers';

describe('formatNumbers', () => {
	it('5+ значных — через NBSP', () => {
		expect(run(formatNumbers, '2345123').text).toBe(`2${NBSP}345${NBSP}123`);
	});
	it('4-значных вне 1900–2100 — через NBSP', () => {
		expect(run(formatNumbers, '1234').text).toBe(`1${NBSP}234`);
	});
	it('4-значных 1900–2100 — НЕ трогает (год)', () => {
		expect(run(formatNumbers, '2024').text).toBe('2024');
		expect(run(formatNumbers, '1900').text).toBe('1900');
	});
	it('год с контекстом «года» — НЕ трогает', () => {
		expect(run(formatNumbers, '2024 года').text).toBe('2024 года');
		expect(run(formatNumbers, '2024 г.').text).toBe('2024 г.');
		expect(run(formatNumbers, '2024 лет').text).toBe('2024 лет');
	});
    it('2024 ₽ — не год (валюта отключает проверку)', () => {
        expect(run(formatNumbers, '2024 ₽').text).toBe(`2${NBSP}024 ₽`);
    });
    it('$100 без пробела — $100 → 100 $', () => {
        expect(run(convertCurrency, '$100').text).toBe(`100${NBSP}$`);
    });
	it('часть даты — НЕ трогает', () => {
		expect(run(formatNumbers, '2023-10-25').text).toBe('2023-10-25');
		expect(run(formatNumbers, '10/2024').text).toBe('10/2024');
	});
	it('десятичная точка → запятая (1–2 знака)', () => {
		expect(run(formatNumbers, '3.14').text).toBe('3,14');
		expect(run(formatNumbers, '3.1').text).toBe('3,1');
	});
	it('IP-адрес НЕ трогает (3 знака после точки)', () => {
		expect(run(formatNumbers, '192.168.1.1').text).toBe('192.168.1.1');
	});
	it('уже с запятой — не трогает', () => {
		expect(run(formatNumbers, '2 345').count).toBe(0);
	});
	it('число с валютой после — форматирует', () => {
		const r = run(formatNumbers, '2024 ₽');
		expect(r.text).toBe(`2${NBSP}024 ₽`);
	});

    it('2024 ₽ — валюта, не год → форматируется', () => {
	    expect(run(formatNumbers, '2024 ₽').text).toBe(`2${NBSP}024 ₽`);
    });

    it('$100 без пробела → 100 $', () => {
	    expect(run(convertCurrency, '$100').text).toBe(`100${NBSP}$`);
    });

});

describe('convertCurrency', () => {
	it('руб. → ₽', () => {
		expect(run(convertCurrency, '100 руб.').text).toBe(`100${NBSP}₽`);
	});
	it('RUR, RUB → ₽ (регистронезависимо)', () => {
		expect(run(convertCurrency, '100 RUR').text).toBe(`100${NBSP}₽`);
		expect(run(convertCurrency, '100 rub').text).toBe(`100${NBSP}₽`);
	});
	it('USD → $', () => {
		expect(run(convertCurrency, '50 USD').text).toBe(`50${NBSP}$`);
	});
	it('EUR → €', () => {
		expect(run(convertCurrency, '25 EUR').text).toBe(`25${NBSP}€`);
	});
	it('$100 → 100 $', () => {
		expect(run(convertCurrency, '$100').text).toBe(`100${NBSP}$`);
	});
	it('100$ → 100 $', () => {
		expect(run(convertCurrency, '100$').text).toBe(`100${NBSP}$`);
	});
	it('100 $ (с пробелом) → 100 $ (NBSP)', () => {
		expect(run(convertCurrency, '100 $').text).toBe(`100${NBSP}$`);
	});
	it('не трогает слово после валюты без цифры', () => {
		expect(run(convertCurrency, 'USD курс').count).toBe(0);
	});
});

describe('fixOrdinals', () => {
	it.each([
		['25-ый', '25-й'],
		['10-ой', '10-й'],
		['3-ая', '3-я'],
		['1-ое', '1-е'],
		['10-ого', '10-го'],
		['5-ому', '5-му'],
		['2-ую', '2-ю'],
		['7-ых', '7-х']
	])('%s → %s', (from, to) => {
		expect(run(fixOrdinals, from).text).toBe(to);
	});

	it('90-е (десятилетие) — НЕ трогает', () => {
		expect(run(fixOrdinals, '90-е годы').count).toBe(0);
	});

	it('25-й уже — не трогает', () => {
		expect(run(fixOrdinals, '25-й').count).toBe(0);
	});
});

describe('convertIsoDates', () => {
	it('2023-10-25 → 25.10.2023', () => {
		expect(run(convertIsoDates, '2023-10-25').text).toBe('25.10.2023');
	});
	it('не трогает невалидные (нет нуля)', () => {
		expect(run(convertIsoDates, '2023-1-5').count).toBe(0);
	});
	it('не трогает в составе числа', () => {
		expect(run(convertIsoDates, '12023-10-25').count).toBe(0);
	});
	it('несколько дат — все заменены', () => {
		expect(run(convertIsoDates, '2023-01-01 и 2024-12-31').text)
			.toBe('01.01.2023 и 31.12.2024');
	});
});

describe('форматы дат и телефонов (§2)', () => {
	it('dateFormat: iso — 25.10.2023 → 2023-10-25', () => {
		expect(run(convertIsoDates, '25.10.2023', { dateFormat: 'iso' }).text).toBe('2023-10-25');
	});
	it('dateFormat по умолчанию — ISO → локальный', () => {
		expect(run(convertIsoDates, '2023-10-25').text).toBe('25.10.2023');
	});
	it('phoneFormat: eight — +7 → 8', () => {
		expect(run(convertPhones, '+7 (800) 555-55-50', { phoneFormat: 'eight' }).text).toBe('8 (800) 555-55-50');
	});
	it('phoneFormat по умолчанию — 8 → +7', () => {
		expect(run(convertPhones, '8 (800) 555-55-50').text).toBe('+7 (800) 555-55-50');
	});
});
