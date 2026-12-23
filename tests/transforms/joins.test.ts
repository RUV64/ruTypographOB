import { describe, it, expect } from 'vitest';
import {
	joinFunctionWords,
	joinParticles,
	joinAddressParts,
	joinReferences,
	joinUnits,
	joinNumberWords,
	joinParentheses
} from '../../src/transforms/joins';
import { run, NBSP } from '../_helpers';

describe('joinFunctionWords', () => {
	it('«в доме» → NBSP', () => {
		expect(run(joinFunctionWords, 'в доме').text).toBe(`в${NBSP}доме`);
	});
	it('«и он» → NBSP', () => {
		expect(run(joinFunctionWords, 'и он').text).toBe(`и${NBSP}он`);
	});

    it('«в и что» — склеивается только «и что»', () => {
	    const r = run(joinFunctionWords, 'в и что');
	    expect(r.text).toBe(`в и${NBSP}что`);
	    expect(r.count).toBe(1);
    });
	it('«в 5 раз» — не склеивает (5 — цифра)', () => {
		expect(run(joinFunctionWords, 'в 5 раз').count).toBe(0);
	});
	it('внутри слова — не срабатывает', () => {
		expect(run(joinFunctionWords, 'вино').count).toBe(0);
	});
	it('«В Доме» с заглавной — работает', () => {
		expect(run(joinFunctionWords, 'В Доме').text).toBe(`В${NBSP}Доме`);
	});
	it.each([
		['во всем', `во${NBSP}всем`],
		['ко мне', `ко${NBSP}мне`],
		['обо всём', `обо${NBSP}всём`]
	])('«%s» → NBSP', (from, to) => {
		const result = run(joinFunctionWords, from);
		expect(result.text).toBe(to);
		expect(result.count).toBe(1);
	});
});

describe('joinParticles', () => {
	it('«если бы» → NBSP', () => {
		expect(run(joinParticles, 'если бы').text).toBe(`если${NBSP}бы`);
	});
	it('«что ли» → NBSP', () => {
		expect(run(joinParticles, 'что ли').text).toBe(`что${NBSP}ли`);
	});
	it('«здесь же» → NBSP', () => {
		expect(run(joinParticles, 'здесь же').text).toBe(`здесь${NBSP}же`);
	});
	it('«былина» — не трогает', () => {
		expect(run(joinParticles, 'былина').count).toBe(0);
	});
	it('через перевод строки — не склеивает', () => {
		expect(run(joinParticles, 'что\nли').count).toBe(0);
	});
});

describe('joinAddressParts', () => {
	it('«дом 14» → NBSP', () => {
		expect(run(joinAddressParts, 'дом 14').text).toBe(`дом${NBSP}14`);
	});
	it('«Либихнехта 14» (имя собственное) → NBSP', () => {
		expect(run(joinAddressParts, 'на Либихнехта 14').text).toBe(`на Либихнехта${NBSP}14`);
	});
	it('«Вчера 5» в начале строки — не трогает', () => {
		expect(run(joinAddressParts, 'Вчера 5 человек').count).toBe(0);
	});
	it('«14а» (с буквой) → NBSP', () => {
		expect(run(joinAddressParts, 'дом 14а').text).toBe(`дом${NBSP}14а`);
	});
	it('«14аб» — не трогает (после 14 идёт буква)', () => {
		expect(run(joinAddressParts, 'дом 14аб').count).toBe(0);
	});
	it('«передом 5» — не трогает', () => {
		expect(run(joinAddressParts, 'передом 5').count).toBe(0);
	});
});

describe('joinReferences', () => {
	it('«№ 5» → NBSP', () => {
		expect(run(joinReferences, '№ 5').text).toBe(`№${NBSP}5`);
	});
	it('«§ 3» → NBSP', () => {
		expect(run(joinReferences, '§ 3').text).toBe(`§${NBSP}3`);
	});
	it('«стр. 10» → NBSP', () => {
		expect(run(joinReferences, 'стр. 10').text).toBe(`стр.${NBSP}10`);
	});
	it('«г. 2024» → NBSP', () => {
		expect(run(joinReferences, 'г. 2024').text).toBe(`г.${NBSP}2024`);
	});
});

describe('joinUnits', () => {
    // В it.each для joinUnits:
    it.each([
	    ['5 кг', `5${NBSP}кг`],
	    ['25 °C', `25${NBSP}°C`],
	    ['25 °С', `25${NBSP}°С`],
	    ['100 %', `100${NBSP}%`],
	    ['100 ₽', `100${NBSP}₽`]
    ])('%s → NBSP', (from, to) => {
	    expect(run(joinUnits, from).text).toBe(to);
    });

    it('25 °С — кириллическая С распознаётся', () => {
	    expect(run(joinUnits, '25 °С').text).toBe(`25${NBSP}°С`);
    });

	it('«5кг» без пробела — тоже склеивает', () => {
		expect(run(joinUnits, '5кг').text).toBe(`5${NBSP}кг`);
	});
	it('«5 кгс» — не трогает (кг + с)', () => {
		expect(run(joinUnits, '5 кгс').count).toBe(0);
	});
	it('«5 км/ч» — длинная единица раньше короткой', () => {
		expect(run(joinUnits, '5 км/ч').text).toBe(`5${NBSP}км/ч`);
	});
});

describe('joinNumberWords', () => {
	it('«5 лет» → NBSP', () => {
		expect(run(joinNumberWords, '5 лет').text).toBe(`5${NBSP}лет`);
	});
	it('«2024 год» → NBSP', () => {
		expect(run(joinNumberWords, '2024 год').text).toBe(`2024${NBSP}год`);
	});
	it('«5–6 лет» (диапазон) → NBSP', () => {
		expect(run(joinNumberWords, '5–6 лет').text).toBe(`5–6${NBSP}лет`);
	});
	it('«5.5 лет» (десятичное) → NBSP', () => {
		expect(run(joinNumberWords, '5.5 лет').text).toBe(`5.5${NBSP}лет`);
	});
	it('«5лет» без пробела — не трогает', () => {
		expect(run(joinNumberWords, '5лет').count).toBe(0);
	});
});

describe('joinParentheses', () => {
	it('«текст (кг)» → NBSP', () => {
		expect(run(joinParentheses, 'текст (кг)').text).toBe(`текст${NBSP}(кг)`);
	});
	it('«a (b)» (латиница) → NBSP', () => {
		expect(run(joinParentheses, 'a (b)').text).toBe(`a${NBSP}(b)`);
	});
	it('«сказал (шёпотом)» — склеивает (осознанный компромисс)', () => {
		expect(run(joinParentheses, 'сказал (шёпотом)').text).toBe(`сказал${NBSP}(шёпотом)`);
	});
});
