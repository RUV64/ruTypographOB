import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { protect } from '../src/protect';
import { toUnicode, fromUnicode } from '../src/format';
import { applyPipeline } from '../src/transforms';
import { settings, mixedText } from './_helpers';
import { createHypher } from '../src/hyphenator';

const hypher = createHypher();

function fullPipeline(text: string): string {
	const { masked, restore } = protect(text, '');
	const { text: t } = applyPipeline(toUnicode(masked), {
		settings: settings(),
		hypher,
		yoDictionary: new Map()
	});
	return restore(fromUnicode(t, true));
}

// ─── Предусловия генераторов ─────────────────────────────────────────
//
// Свойства «frontmatter не меняется» и «code-блок не меняется» проверяют текст
// ВНУТРИ защищённого региона. Если сгенерированное содержимое само содержит
// закрывающую строку (`---` для frontmatter, ``` ``` ``` для кода), регион
// закончится раньше и остаток пойдёт в обработку как проза — свойство
// проверяло бы не то, что заявлено. Поэтому такие тела исключаются.

const FRONTMATTER_CLOSER = /^---[ \t]*$/;
const CODE_FENCE = /^```[ \t]*$/;

/** Строка, у которой ни одна строка не закрывает защищённый регион. */
function bodyWithoutCloser(closer: RegExp, maxLength: number) {
	return fc.string({ maxLength }).filter(
		(s) => !s.split('\n').some((line) => closer.test(line))
	);
}

describe('pipeline — property-based', () => {
	it('не падает на любом входе', () => {
		fc.assert(
			fc.property(fc.string({ maxLength: 500 }), (text) => {
				expect(() => fullPipeline(text)).not.toThrow();
			}),
			{ numRuns: 200 }
		);
	});

	it('размер выхода не превышает вход более чем в 3 раза', () => {
		fc.assert(
			fc.property(mixedText, (text) => {
				const out = fullPipeline(text);
				expect(out.length).toBeLessThanOrEqual(text.length * 3 + 100);
			}),
			{ numRuns: 100 }
		);
	});

	it('идемпотентность на типичных текстах', () => {
		fc.assert(
			fc.property(mixedText, (text) => {
				const once = fullPipeline(text);
				const twice = fullPipeline(once);
				expect(twice).toBe(once);
			}),
			{ numRuns: 100 }
		);
	});

	it('идемпотентность на смеси знаков и пробелов (правила не «гоняют» текст)', () => {
		// «Лишние пробелы» убирают пробел и могут склеить знаки («: :» → «::»),
		// а дубли знаков схлопывает более раннее правило «Пунктуация». Пайплайн
		// обязан довести такой текст до неподвижной точки за один вызов.
		fc.assert(
			fc.property(fc.stringMatching(/^[:\t!?,;. ]{0,40}$/), (text) => {
				const once = fullPipeline(text);
				expect(fullPipeline(once)).toBe(once);
			}),
			{ numRuns: 300 }
		);
	});

	it('frontmatter не меняется', () => {
		fc.assert(
			fc.property(bodyWithoutCloser(FRONTMATTER_CLOSER, 200), (body) => {
				const text = `---\ntitle: ${body}\n---\n\nОн сказал "привет".`;
				const out = fullPipeline(text);
				expect(out).toContain(`---\ntitle: ${body}\n---`);
			}),
			{ numRuns: 50 }
		);
	});

	it('code-блок не меняется', () => {
		fc.assert(
			fc.property(bodyWithoutCloser(CODE_FENCE, 100), (code) => {
				const text = '```\n' + code + '\n```';
				expect(fullPipeline(text)).toBe(text);
			}),
			{ numRuns: 50 }
		);
	});
});

/**
 * Регрессии неидемпотентности: раньше повторный прогон менял текст, потому что
 * «Лишние пробелы» (позднее правило) склеивали знаки, а «Пунктуация» (раннее)
 * больше не выполнялась. Случай ловился property-тестом.
 */
describe('pipeline — идемпотентность: регрессии', () => {
	const cases: Array<[string, string]> = [
		['пробел перед знаком склеивает дубль', ':\t:'],
		['дубль знака после склейки', ':\t:!'],
		['дубль вопроса после склейки', ':\t::?'],
		['смешанные знаки, буква и пробел', ':»,{_ё?\t?'],
		['вопросительный и восклицательный знаки', '!?\t?!']
	];

	for (const [name, input] of cases) {
		it(`${name}: повторный прогон не меняет текст`, () => {
			const once = fullPipeline(input);
			expect(fullPipeline(once)).toBe(once);
		});
	}

	it('склейка убирает дубль знака сразу («: :» → «:»)', () => {
		expect(fullPipeline(':\t:')).toBe(':');
		expect(fullPipeline(':\t:!')).toBe(':!');
		expect(fullPipeline(':\t::?')).toBe(':?');
	});
});
