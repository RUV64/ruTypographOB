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

	it('roundtrip с customReplacements', () => {
		fc.assert(
			fc.property(
				mixedText,
				fc.constantFrom('', '!все люди', '!фраза -> замена', '!a -> b\n!c'),
				(text, custom) => {
					const { masked, restore } = protect(text, custom);
					expect(restore(masked)).toBe(text);
				}
			),
			{ numRuns: 100 }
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

	it('прозрачность: текст без спецконструкций не маскируется', () => {
		const plain = fc.stringMatching(/^[а-яёА-ЯЁa-zA-Z0-9 .,;:!?]{0,100}$/);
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
});
