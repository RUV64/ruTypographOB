import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import * as T from '../src/transforms';
import type { Transform } from '../src/types';
import { settings, russianWord, mixedText } from './_helpers';

const ctx = (overrides = {}) => ({
	settings: settings({ enableSoftHyphens: true, minWordLength: 3, ...overrides }),
	hypher: {
		hyphenate: (w: string): string[] => (w.length > 4 ? [w.slice(0, 2), w.slice(2)] : [w])
	} as any,
	yoDictionary: new Map()
});

/** Список идемпотентных правил (без custom). */
const idempotent: Array<[string, Transform]> = [
	['convertEllipsis', T.convertEllipsis],
	['fixPunctuation', T.fixPunctuation],
	['switchKeyboardLayout', T.switchKeyboardLayout],
	['convertArrows', T.convertArrows],
	['convertMathSymbols', T.convertMathSymbols],
	['convertCopyright', T.convertCopyright],
	['formatNumbers', T.formatNumbers],
	['convertCurrency', T.convertCurrency],
	['fixOrdinals', T.fixOrdinals],
	['convertIsoDates', T.convertIsoDates],
	['addSoftHyphens', T.addSoftHyphens],
	['joinFunctionWords', T.joinFunctionWords],
	['joinParticles', T.joinParticles],
	['joinAddressParts', T.joinAddressParts],
	['joinReferences', T.joinReferences],
	['joinUnits', T.joinUnits],
	['joinNumberWords', T.joinNumberWords],
	['joinParentheses', T.joinParentheses],
	['convertDialogueDashes', T.convertDialogueDashes],
	['extendDashes', T.extendDashes],
	['cleanupSpaces', T.cleanupSpaces],
	['extendedNbsp', T.extendedNbsp]
];

describe('transforms — property-based', () => {
	describe('идемпотентность: f(f(x)) === f(x)', () => {
		for (const [name, fn] of idempotent) {
			it(name, () => {
				fc.assert(
					fc.property(mixedText, (text) => {
						const once = fn(text, ctx());
						const twice = fn(once.text, ctx());
						expect(twice.text).toBe(once.text);
					}),
					{ numRuns: 100 }
				);
			});
		}
	});

	describe('пустой вход: f("") === { text: "", count: 0 }', () => {
		for (const [name, fn] of idempotent) {
			it(name, () => {
				const r = fn('', ctx());
				expect(r.text).toBe('');
				expect(r.count).toBe(0);
			});
		}
	});

	describe('count не больше длины входа', () => {
		for (const [name, fn] of idempotent) {
			it(name, () => {
				fc.assert(
					fc.property(mixedText, (text) => {
						const r = fn(text, ctx());
						expect(r.count).toBeLessThanOrEqual(text.length + 1);
					}),
					{ numRuns: 50 }
				);
			});
		}
	});

	it('convertQuotes: идемпотентность на простых текстах', () => {
		fc.assert(
			fc.property(mixedText, (text) => {
				const once = T.convertQuotes(text, ctx());
				const twice = T.convertQuotes(once.text, ctx());
				expect(twice.text).toBe(once.text);
			}),
			{ numRuns: 100 }
		);
	});

	it('addSoftHyphens: не удваивает SHY', () => {
		fc.assert(
			fc.property(russianWord, (word) => {
				const once = T.addSoftHyphens(word, ctx());
				const twice = T.addSoftHyphens(once.text, ctx());
				expect(twice.text).toBe(once.text);
				expect((twice.text.match(/\u00AD/g) ?? []).length).toBe(
					(once.text.match(/\u00AD/g) ?? []).length
				);
			}),
			{ numRuns: 100 }
		);
	});

	it('joinFunctionWords: не добавляет NBSP повторно', () => {
		fc.assert(
			fc.property(russianWord, russianWord, (a, b) => {
				const text = `в ${a} и ${b}`;
				const once = T.joinFunctionWords(text, ctx());
				const twice = T.joinFunctionWords(once.text, ctx());
				expect(twice.text).toBe(once.text);
			}),
			{ numRuns: 100 }
		);
	});
});
