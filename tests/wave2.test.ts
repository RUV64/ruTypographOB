import { describe, it, expect } from 'vitest';
import * as T from '../src/transforms';
import { run, NBSP } from './_helpers';

describe('Wave 2 — новые правила', () => {
	describe('Римские цифры', () => {
		it('ХХI → XXI', () => expect(run(T.convertRomanNumerals, 'ХХI век').text).toBe('XXI век'));
		it('ХVIII → XVIII', () => expect(run(T.convertRomanNumerals, 'ХVIII').text).toBe('XVIII'));
		it('XIX (латиница) не трогает', () => expect(run(T.convertRomanNumerals, 'XIX').count).toBe(0));
		it('смешанное: ХIХ век', () => expect(run(T.convertRomanNumerals, 'ХIХ век').text).toBe('XIX век'));
	});

	describe('Повторы', () => {
		it('и и → и', () => expect(run(T.removeWordRepeats, 'и и вот').text).toBe('и вот'));
		it('он он сказал → он сказал', () => expect(run(T.removeWordRepeats, 'он он сказал').text).toBe('он сказал'));
		it('не трогает одиночное', () => expect(run(T.removeWordRepeats, 'и вот').count).toBe(0));
	});

	describe('Пробелы после знаков', () => {
		it('а,б → а, б', () => expect(run(T.forceSpacesAfterPunct, 'а,б').text).toBe('а, б'));
		it('1,5 не трогает', () => expect(run(T.forceSpacesAfterPunct, '1,5').count).toBe(0));
		it('10:30 не трогает', () => expect(run(T.forceSpacesAfterPunct, '10:30').count).toBe(0));
		it('Привет!Он → Привет! Он', () => expect(run(T.forceSpacesAfterPunct, 'Привет!Он').text).toBe('Привет! Он'));
	});

	describe('NBSP после числа (общее)', () => {
		it('5 грамм → 5 NBSP грамм', () => expect(run(T.joinNumberAnyWord, '5 грамм').text).toBe(`5${NBSP}грамм`));
		it('15 июля → NBSP', () => expect(run(T.joinNumberAnyWord, '15 июля').text).toBe(`15${NBSP}июля`));
		it('5 a (латиница) не трогает', () => expect(run(T.joinNumberAnyWord, '5 a').count).toBe(0));
	});

	describe('NBSP в конце фразы', () => {
		it('за 5. → за NBSP 5.', () => expect(run(T.sentenceEndNbsp, 'за 5.').text).toBe(`за${NBSP}5.`));
		it('и вот. → и NBSP вот.', () => expect(run(T.sentenceEndNbsp, 'и вот.').text).toBe(`и${NBSP}вот.`));
	});

	describe('Дефисные частицы (расширенные)', () => {
		it('слово - слово → слово — слово', () => {
			expect(run(T.extendDashes, 'первое - второе').text).toBe('первое — второе');
		});
	});

	describe('ISO-даты и месяцы', () => {
		it('2 Мая → 2 мая', () => expect(run(T.convertIsoDates, '2 Мая').text).toBe('2 мая'));
		it('5 Сентября → 5 сентября', () => expect(run(T.convertIsoDates, '5 Сентября').text).toBe('5 сентября'));
	});

	describe('Punctuation #103', () => {
		it('?… → ?..', () => expect(run(T.fixPunctuation, 'Что?…').text).toBe('Что?..'));
		it('…, → …', () => expect(run(T.fixPunctuation, 'Подожди…,').text).toBe('Подожди…'));
	});

    describe('short words extension (opt-in)', () => {
	    it('joinFunctionWords не трогает «он» (не служебное)', () => {
		    expect(run(T.joinFunctionWords, 'он был').count).toBe(0);
		    expect(run(T.joinFunctionWords, 'он был').text).toBe('он был');
	    });
	    it('joinShortWords: он был → он NBSP был', () => {
		    expect(run(T.joinShortWords, 'он был').text).toBe(`он${NBSP}был`);
	    });
	    it('joinShortWords: мы с тобой — «мы» склеивается, «с» уже в func', () => {
		    const r = run(T.joinShortWords, 'мы с тобой');
		    expect(r.text).toBe(`мы с${NBSP}тобой`); // «с» уже func, «мы» короткое
	    });
	    it('joinShortWords не дублирует NBSP', () => {
		    const once = run(T.joinShortWords, 'он был');
		    const twice = run(T.joinShortWords, once.text);
		    expect(twice.text).toBe(once.text);
	    });
    });
});
