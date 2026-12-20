#!/usr/bin/env tsx
/**
 * CLI: типографика текста через headless-ядро (релиз 3.0, §6).
 *
 * Использование:
 *   pnpm run core:cli file.md                        # обработать файл
 *   cat file.md | pnpm run core:cli                  # читать из stdin
 *   pnpm run core:cli -- --mode=full file.md         # режим: full | typography-only | hyphens-only
 *
 * Мягкие переносы в этом CLI не расставляются (нужен словарь переносов) —
 * по умолчанию режим `typography-only`.
 */
import { readFileSync } from 'node:fs';
import { processTypographText, DEFAULT_SETTINGS } from '../src/core/index';
import type { TypographyMode } from '../src/core/settings';

const args = process.argv.slice(2);
const modeArg = args.find((arg) => arg.startsWith('--mode='));
const mode = (modeArg ? modeArg.slice('--mode='.length) : 'typography-only') as TypographyMode;
const files = args.filter((arg) => !arg.startsWith('--'));

const input = files.length > 0 ? readFileSync(files[0], 'utf8') : readFileSync(0, 'utf8');

// Заглушка-переносчик: используется только при режиме с мягкими переносами.
const hypher = { hyphenate: (word: string): string[] => [word] };

const { text } = processTypographText(
	input,
	{
		settings: { ...DEFAULT_SETTINGS, enableSoftHyphens: mode === 'hyphens-only' },
		hypher: hypher as never,
		yoDictionary: new Map()
	},
	{ mode }
);

process.stdout.write(text);
