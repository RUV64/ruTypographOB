import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { protect } from '../src/protect';
import { mixedText, textWithSpecials } from './_helpers';

describe('protect — property-based', () => {
	it('roundtrip: restore(protect(t).masked) === t для любого текста', () => {
		fc.assert(
			fc.property(mixedText, (text) => {
				const { masked, restore } = protect(text, '');
				expect(restore(masked)).toBe(text);
			}),
			{ numRuns: 200 }
		);
	});

    it('roundtrip с customReplacements (только !фраза без ->)', () => {
	    fc.assert(
		    fc.property(
			    mixedText,
			    fc.constantFrom('', '!все люди', '!a', '!слово\n!другое', '!a b c'),
			    (text, custom) => {
				    const { masked, restore } = protect(text, custom);
				    expect(restore(masked)).toBe(text);
			    }
		    ),
		    { numRuns: 100 }
	    );
    });

    it('!фраза -> замена принудительно заменяет (не roundtrip)', () => {
	    fc.assert(
		    fc.property(
			    fc.constantFrom(
				    ['a', '!a -> b', 'b'],
				    ['слово', '!слово -> замена', 'замена'],
				    ['x y', '!x y -> z', 'z']
			    ),
			    ([text, custom, expected]) => {
				    const { masked, restore } = protect(text as string, custom as string);
				    expect(restore(masked)).toBe(expected);
			    }
		    ),
		    { numRuns: 20 }
	    );
    });

	it('не падает ни на каком входе', () => {
		fc.assert(
			fc.property(fc.string({ minLength: 0, maxLength: 500 }), (text) => {
				expect(() => protect(text, '')).not.toThrow();
			}),
			{ numRuns: 300 }
		);
	});

	it('идемпотентность: protect(restore(protect(t).masked)) даёт тот же результат', () => {
		fc.assert(
			fc.property(mixedText, (text) => {
				const first = protect(text, '');
				const restored = first.restore(first.masked);
				const second = protect(restored, '');
				expect(second.masked).toBe(first.masked);
			}),
			{ numRuns: 100 }
		);
	});

    it('restore идемпотентен: restore(masked) === restore(restore(masked))', () => {
	    fc.assert(
		    fc.property(textWithSpecials, (text) => {
			    const { masked, restore } = protect(text, '');
			    const once = restore(masked);
			    const twice = restore(once);
			    expect(twice).toBe(once);
		    }),
		    { numRuns: 200 }
	    );
    });

    it('restore(masked) не содержит PUA-плейсхолдеров', () => {
	    fc.assert(
		    fc.property(textWithSpecials, (text) => {
			    const { masked, restore } = protect(text, '');
			    const restored = restore(masked);
			    // После восстановления не должно остаться \uE000\d+\uE001
			    expect(restored).not.toMatch(/\uE000\d+\uE001/);
		    }),
		    { numRuns: 200 }
	    );
    });

	it('прозрачность: текст без спецконструкций не маскируется', () => {
		// Плейн-текст, но БЕЗ MyST-конструкций, которые protect маскирует
		// намеренно (см. src/protect.ts, правило 6): колонковый fence `:::…`
		// и опции директив `:name:` в начале строки. Иначе тест флакует.
		// Паттерн ниже зеркалит правило 6 один-в-один.
		const MYST = /^[ \t]*(?::{3,}|:[a-zA-Z0-9_-]+:)/;
		const plain = fc
			.stringMatching(/^[а-яёА-ЯЁa-zA-Z0-9 .,;:!?]{0,100}$/)
			.filter((text) => !MYST.test(text));
		fc.assert(
			fc.property(plain, (text) => {
				const { masked } = protect(text, '');
				expect(masked).toBe(text);
			}),
			{ numRuns: 100 }
		);
	});

	it('защищённые фрагменты не искажаются', () => {
		fc.assert(
			fc.property(textWithSpecials, (text) => {
				const { masked, restore } = protect(text, '');
				expect(restore(masked)).toBe(text);
			}),
			{ numRuns: 200 }
		);
	});

	it('все защищённые фрагменты становятся PUA-токенами', () => {
		const fragments = [
			'`code`',
			'```\nfenced\n```',
			'$x$',
			'$$y$$',
			'\\(z\\)',
			'[a](b)',
			'[[w]]',
			'#tag',
			'<b>x</b>',
			'<!-- c -->',
			'> [!note]',
			'текст ^block-id'
		];
		for (const frag of fragments) {
			const { masked } = protect(frag, '');
			expect(masked).toContain('\uE000');
			expect(masked).toContain('\uE001');
		}
	});

	it('произвольный текст с маскированными регионами восстанавливается дословно', () => {
		const prefixes = ['', 'a ', 'привет ', '5 кг '];
		const suffixes = ['', ' b', ' мир', '.'];
        const bodies = [
	        '`x`', '```\ny\n```', '$a$', '$$b$$', '\\(c\\)', '\\(d\\)',
	        '[e](f)', '[[g]]', '#h', '<i>j</i>', '<!-- k -->', '> [!note]', ' ^l'
        ];
		fc.assert(
			fc.property(
				fc.constantFrom(...prefixes),
				fc.constantFrom(...bodies),
				fc.constantFrom(...suffixes),
				(p, b, s) => {
					const text = `${p}${b}${s}`;
					const { masked, restore } = protect(text, '');
					expect(restore(masked)).toBe(text);
				}
			),
			{ numRuns: 100 }
		);
	});

    it('вложенные плейсхолдеры: fenced code оборачивает HTML-комментарий', () => {
	    // Этот вход нашёл fast-check как контрпример: HTML-комментарий
	    // маскируется раньше fenced code, и fenced захватывает плейсхолдер.
	    // Фикс `put` восстанавливает вложенный плейсхолдер перед сохранением —
	    // без него `restore` оставил бы \uE0000\uE001 внутри.
	    const text = '```\nfenced\n``` <!-- c --> ```\nfenced\n```';
	    const { masked, restore } = protect(text, '');
	    expect(restore(masked)).toBe(text);
    });

    it('PUA в исходнике санитизируется, restore возвращает оригинал', () => {
	    const text = 'Обычный \uE000999\uE001 текст';
	    const { masked, restore } = protect(text, '');
	    // Санитизация: \uE000 → \uE010, \uE001 → \uE011.
	    expect(masked).toBe('Обычный \uE010999\uE011 текст');
	    // Roundtrip: restore возвращает оригинал.
	    expect(restore(masked)).toBe(text);
    });

    it('PUA-последовательность из нескольких плейсхолдеров', () => {
	    const text = '\uE0000\uE001 \uE0001\uE001';
	    const { masked, restore } = protect(text, '');
	    expect(restore(masked)).toBe(text);
    });

});
