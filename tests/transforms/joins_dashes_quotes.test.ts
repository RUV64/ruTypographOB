import { describe, it, expect } from 'vitest';
import { run, NBSP } from '../../tests/_helpers';
import {
	joinFunctionWords, joinParticles, joinUnits, joinNumberWords, joinReferences,
	joinShortWords, joinAddressParts, joinParentheses
} from '../../src/transforms/joins';
import { extendDashes, convertDialogueDashes } from '../../src/transforms/dashes';
import { convertQuotes } from '../../src/transforms/quotes';

describe('transforms/joins', () => {
	it('склеивает служебные слова и частицы', () => {
		expect(run(joinFunctionWords, 'в доме и на улице').text).toBe(`в${NBSP}доме и на${NBSP}улице`);
		expect(run(joinParticles, 'если бы он знал').text).toBe(`если${NBSP}бы он знал`);
	});

	it('склеивает адреса, ссылки, единицы и числа со словами', () => {
		expect(run(joinAddressParts, 'дом 14, ул. Ленина 5').text).toContain(`дом${NBSP}14`);
		expect(run(joinReferences, 'см. стр. 10, г. 2024, № 5').text).toContain(`стр.${NBSP}10`);
		expect(run(joinUnits, '5 кг 25 °C 100 км/ч').text).toBe(`5${NBSP}кг 25${NBSP}°C 100${NBSP}км/ч`);
		expect(run(joinNumberWords, '5 лет 2024 года 5–6 дней').text).toBe(`5${NBSP}лет 2024${NBSP}года 5–6${NBSP}дней`);
	});

	it('опциональные склейки: короткие слова и скобки', () => {
		expect(run(joinShortWords, 'он был я тут').text).toContain(`он${NBSP}был`);
		expect(run(joinParentheses, 'текст (кг)').text).toBe(`текст${NBSP}(кг)`);
	});
});

describe('transforms/dashes & quotes', () => {
	it('диалоговые и расширенные тире/дефисы', () => {
		expect(run(convertDialogueDashes, '- Привет\n- ответ').text).toBe(`—${NBSP}Привет\n- ответ`);
		const r = run(extendDashes, '1999-2000 XVII-XVIII 10-15 мая май-июнь 10:00-12:00 из за кое кто слово - слово');
		expect(r.text).toContain('1999—2000');
		expect(r.text).toContain('XVII—XVIII');
		expect(r.text).toContain('10—15 мая');
		expect(r.text).toContain('май—июнь');
		expect(r.text).toContain('10:00—12:00');
		expect(r.text).toContain('из-за');
		expect(r.text).toContain('кое-кто');
		expect(r.text).toContain('слово — слово');
	});

	it('кавычки с вложенностью', () => {
		expect(run(convertQuotes, '"текст"').text).toBe('«текст»');
		expect(run(convertQuotes, '"он сказал "привет""').text).toBe('«он сказал „привет“»');
	});
});
