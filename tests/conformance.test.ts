import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { processTypographText, DEFAULT_SETTINGS } from '../src/core';
import { escapeNonAscii } from '../scripts/lib/escape.mjs';
import type { RushyfenSettings } from '../src/types';
import type { Hypher } from '../src/vendor/hypher';

/**
 * Conformance-набор (формат «спека + фикстуры», по мотивам polytypo).
 *
 * Каждый кейс `spec/fixtures/<locale>.json` прогоняется через полный пайплайн
 * и проверяется по двум инвариантам:
 *   1. `transform(in) === out` — точное совпадение;
 *   2. `transform(out) === out` — идемпотентность.
 *
 * Фикстуры в репозитории хранятся с ЛИТЕРАЛЬНЫМИ символами (U+00A0 и т.п.),
 * а рядом лежит `*.escaped.json` — зеркало с `\uXXXX`, пригодное для ревью
 * невидимых символов в диффе. Тест следит, что зеркало в синхроне.
 */

const DIR = 'spec/fixtures';
const noHyphenation = { hyphenate: (word: string) => [word] } as unknown as Hypher;

interface ConformanceCase {
	id: string;
	rule: string;
	settings?: Partial<RushyfenSettings>;
	in: string;
	out: string;
}
interface Fixture {
	locale: string;
	specVersion: string;
	cases: ConformanceCase[];
}

const fixtureFiles = readdirSync(DIR)
	.filter((name) => name.endsWith('.json') && !name.endsWith('.escaped.json'))
	.sort();

function transform(input: string, settings: RushyfenSettings): string {
	return processTypographText(input, { settings, hypher: noHyphenation, yoDictionary: new Map() }, { mode: 'full' }).text;
}

describe('conformance (spec/fixtures)', () => {
	for (const file of fixtureFiles) {
		const fixture = JSON.parse(readFileSync(join(DIR, file), 'utf8')) as Fixture;

		describe(`${fixture.locale} — ${file}`, () => {
			for (const c of fixture.cases) {
				const settings: RushyfenSettings = {
					...DEFAULT_SETTINGS,
					enableSoftHyphens: false,
					...c.settings
				};

				it(`${c.id} [${c.rule}]`, () => {
					expect(transform(c.in, settings), 'вывод не совпал с эталоном').toBe(c.out);
					expect(transform(c.out, settings), 'не идемпотентно').toBe(c.out);
				});
			}
		});
	}

	it('экранированное зеркало фикстур в синхроне', () => {
		for (const file of fixtureFiles) {
			const source = readFileSync(join(DIR, file), 'utf8');
			const mirrorPath = join(DIR, file.replace(/\.json$/, '.escaped.json'));
			const mirror = readFileSync(mirrorPath, 'utf8');
			expect(mirror, `${mirrorPath} устарел — запустите: pnpm run fixtures:escape`).toBe(escapeNonAscii(source));
		}
	});
});
