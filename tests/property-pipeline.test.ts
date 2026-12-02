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

	it('frontmatter не меняется', () => {
		fc.assert(
			fc.property(fc.string({ maxLength: 200 }), (body) => {
				const text = `---\ntitle: ${body}\n---\n\nОн сказал "привет".`;
				const out = fullPipeline(text);
				expect(out).toContain(`---\ntitle: ${body}\n---`);
			}),
			{ numRuns: 50 }
		);
	});

	it('code-блок не меняется', () => {
		fc.assert(
			fc.property(fc.string({ maxLength: 100 }), (code) => {
				const text = '```\n' + code + '\n```';
				expect(fullPipeline(text)).toBe(text);
			}),
			{ numRuns: 50 }
		);
	});
});
