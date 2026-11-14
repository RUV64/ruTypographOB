import { describe, it, expect } from 'vitest';
import * as T from '../src/transforms';
import { run, NBSP } from './_helpers';

describe('Wave 1 — новые правила', () => {
	describe('Дроби (#20)', () => {
		it('1/2 → ½', () => expect(run(T.convertFractions, '1/2').text).toBe('½'));
		it('1/4 → ¼', () => expect(run(T.convertFractions, '1/4').text).toBe('¼'));
		it('3/4 → ¾', () => expect(run(T.convertFractions, '3/4').text).toBe('¾'));
		it('1/2 чашки → ½ чашки', () => expect(run(T.convertFractions, '1/2 чашки').text).toBe('½ чашки'));
		it('11/2 не трогает', () => expect(run(T.convertFractions, '11/2').count).toBe(0));
		it('a1/2b не трогает', () => expect(run(T.convertFractions, 'a1/2b').count).toBe(0));
	});

	describe('Апостроф (#25)', () => {
		it("О'Коннор → О’Коннор", () => {
			expect(run(T.convertApostrophe, "О'Коннор").text).toBe('О\u2019Коннор');
		});
		it("don't → don’t", () => {
			expect(run(T.convertApostrophe, "don't").text).toBe('don\u2019t');
		});
		it('не трогает кавычки', () => {
			expect(run(T.convertApostrophe, '"a"').count).toBe(0);
		});
	});

	describe('Спецсимволы (#104, #106)', () => {
		it('№№ → №', () => expect(run(T.convertSymbolsMisc, '№№ 5').text).toBe('№ 5'));
		it('…друг → … друг', () => expect(run(T.convertSymbolsMisc, 'Подожди…друг').text).toBe('Подожди… друг'));
		it('…, → …', () => expect(run(T.convertSymbolsMisc, 'Подожди…, друг').text).toBe('Подожди… друг'));
	});

	describe('BOM (#23)', () => {
		it('удаляет BOM в начале', () => {
			expect(run(T.removeBOM, '\uFEFFтекст').text).toBe('текст');
		});
		it('BOM в середине не трогает', () => {
			expect(run(T.removeBOM, 'текст\uFEFF').count).toBe(0);
		});
	});

	describe('Млн/млрд NBSP (#85)', () => {
		it('5 млн → 5 NBSP млн', () => {
			expect(run(T.joinMillionsNbsp, '5 млн').text).toBe(`5${NBSP}млн`);
		});
		it('10 тыс. → 10 NBSP тыс.', () => {
			expect(run(T.joinMillionsNbsp, '10 тыс.').text).toBe(`10${NBSP}тыс.`);
		});
		it('100 млрд', () => {
			expect(run(T.joinMillionsNbsp, '100 млрд').text).toBe(`100${NBSP}млрд`);
		});
	});

	describe('Телефоны (#99)', () => {
		it('8 (800) 555-55-50 → +7 (800) 555-55-50', () => {
			expect(run(T.convertPhones, '8 (800) 555-55-50').text).toBe('+7 (800) 555-55-50');
		});
		it('8-800-555-55-50 → +7 (800) 555-55-50', () => {
			expect(run(T.convertPhones, '8-800-555-55-50').text).toBe('+7 (800) 555-55-50');
		});
		it('+7 (495) 500-55-50 — уже нормализован', () => {
			expect(run(T.convertPhones, '+7 (495) 500-55-50').text).toBe('+7 (495) 500-55-50');
		});
	});

	describe('Расширенные тире (#55, #56, #66, #69, #71, #72)', () => {
		it('XVII-XVIII → XVII—XVIII', () => {
			expect(run(T.extendDashes, 'XVII-XVIII').text).toBe('XVII—XVIII');
		});
		it('1999-2000 → 1999—2000', () => {
			expect(run(T.extendDashes, '1999-2000').text).toBe('1999—2000');
		});
		it('май-июнь → май—июнь', () => {
			expect(run(T.extendDashes, 'май-июнь').text).toBe('май—июнь');
		});
		it('10-15 мая → 10—15 мая', () => {
			expect(run(T.extendDashes, '10-15 мая').text).toBe('10—15 мая');
		});
		it('пн-вт → пн—вт', () => {
			expect(run(T.extendDashes, 'пн-вт').text).toBe('пн—вт');
		});
		it('10:00-12:00 → 10:00—12:00', () => {
			expect(run(T.extendDashes, '10:00-12:00').text).toBe('10:00—12:00');
		});
		it('80-90-е → 80—90-е (существующее)', () => {
			expect(run(T.extendDashes, '80-90-е гг.').text).toBe('80—90-е гг.');
		});
	});

	describe('Дефисные частицы (#57, #62, #63)', () => {
		it('кое кто → кое-кто', () => {
			expect(run(T.extendDashes, 'кое кто').text).toBe('кое-кто');
		});
		it('кой кто → кой-кто', () => {
			expect(run(T.extendDashes, 'кой кто').text).toBe('кой-кто');
		});
		it('де факто → де-факто', () => {
			expect(run(T.extendDashes, 'де факто').text).toBe('де-факто');
		});
		it('де юре → де-юре', () => {
			expect(run(T.extendDashes, 'де юре').text).toBe('де-юре');
		});
		it('скажи ка → скажи-ка', () => {
			expect(run(T.extendDashes, 'скажи ка').text).toBe('скажи-ка');
		});
		it('смотри кась → смотри-кась', () => {
			expect(run(T.extendDashes, 'смотри кась').text).toBe('смотри-кась');
		});
	});

	describe('Расширенные NBSP (#77, #81, #86, #92)', () => {
		it('т. д. → т. NBSP д.', () => {
			expect(run(T.extendedNbsp, 'т. д.').text).toBe(`т.${NBSP}д.`);
		});
		it('т. е. → т. NBSP е.', () => {
			expect(run(T.extendedNbsp, 'т. е.').text).toBe(`т.${NBSP}е.`);
		});
		it('в. в. → вв.', () => {
			expect(run(T.extendedNbsp, 'XVII в. в.').text).toBe('XVII вв.');
		});
		it('г.г. → гг.', () => {
			expect(run(T.extendedNbsp, '2020-2024 г.г.').text).toBe('2020-2024 гг.');
		});
		it('ООО «Ромашка» → NBSP', () => {
			expect(run(T.extendedNbsp, 'ООО «Ромашка»').text).toBe(`ООО${NBSP}«Ромашка»`);
		});
	});

	describe('Число + месяц (#82)', () => {
		it('5 мая → 5 NBSP мая', () => {
			expect(run(T.joinNumberWords, '5 мая').text).toBe(`5${NBSP}мая`);
		});
		it('1 сентября', () => {
			expect(run(T.joinNumberWords, '1 сентября').text).toBe(`1${NBSP}сентября`);
		});
	});
});
