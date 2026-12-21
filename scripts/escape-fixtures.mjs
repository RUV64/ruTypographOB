#!/usr/bin/env node
/**
 * Экранированное зеркало фикстур (взято по мотивам polytypo).
 *
 * Для каждого `spec/fixtures/<name>.json` пишет `<name>.escaped.json`,
 * в котором все не-ASCII символы заменены на `\uXXXX`. Это нужно для ревью:
 * невидимые U+00A0 (NBSP), U+2011 (неразрывный дефис), U+2012 (цифровое тире)
 * и т.п. не видны глазом в диффе — а в зеркале видны.
 *
 * Запуск: node scripts/escape-fixtures.mjs  (или pnpm run fixtures:escape)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { escapeNonAscii } from './lib/escape.mjs';

const DIR = 'spec/fixtures';

for (const name of readdirSync(DIR).sort()) {
	if (!name.endsWith('.json') || name.endsWith('.escaped.json')) continue;
	const src = join(DIR, name);
	const dest = join(DIR, name.replace(/\.json$/, '.escaped.json'));
	writeFileSync(dest, escapeNonAscii(readFileSync(src, 'utf8')), 'utf8');
	console.log(`[escape-fixtures] ${src} → ${dest}`);
}
