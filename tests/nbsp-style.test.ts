import { describe, it, expect } from 'vitest';
import { applyNbspStyle } from '../src/transforms/spaces';
import { processTypographText, DEFAULT_SETTINGS } from '../src/core';
import { fakeHypher, settings } from './_helpers';
import type { RushyfenSettings, TransformContext } from '../src/types';

function ctx(nbspSymbol: RushyfenSettings['nbspSymbol']): TransformContext {
	return { settings: settings({ nbspSymbol }), hypher: null as never, yoDictionary: new Map() };
}

/**
 * Политика NBSP (§2): форма неразрывного пробела, расставляемого правилами.
 */
describe('applyNbspStyle', () => {
	it('NBSP (по умолчанию) — no-op', () => {
		const r = applyNbspStyle('5\u00A0кг', ctx('nbsp'));
		expect(r.text).toBe('5\u00A0кг');
		expect(r.count).toBe(0);
	});

	it('узкий → U+202F', () => {
		expect(applyNbspStyle('5\u00A0кг', ctx('narrow')).text).toBe('5\u202Fкг');
	});

	it('обычный → пробел', () => {
		expect(applyNbspStyle('5\u00A0кг', ctx('space')).text).toBe('5 кг');
	});

	it('считает замены', () => {
		expect(applyNbspStyle('a\u00A0b\u00A0c', ctx('narrow')).count).toBe(2);
	});
});

describe('nbspStyle в пайплайне', () => {
	const run = (text: string, nbspSymbol: RushyfenSettings['nbspSymbol']): string =>
		processTypographText(
			text,
			{
				settings: { ...DEFAULT_SETTINGS, enableSoftHyphens: false, nbspSymbol },
				hypher: fakeHypher({}),
				yoDictionary: new Map()
			},
			{ mode: 'full' }
		).text;

	it('склейка служебных слов получает выбранный символ', () => {
		expect(run('в доме', 'nbsp')).toBe('в\u00A0доме');
		expect(run('в доме', 'narrow')).toBe('в\u202Fдоме');
		expect(run('в доме', 'space')).toBe('в доме');
	});
});
