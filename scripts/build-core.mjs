#!/usr/bin/env node
/**
 * Сборка headless-пакета `@rutypograph/core` (релиз 3.0, §6).
 *
 * Собирает `src/core/index.ts` в standalone ESM/CJS без зависимостей
 * (Obsidian и CodeMirror в ядро не входят) и генерирует `dist/core/package.json`,
 * README и копию лицензии — чтобы пакет можно было публиковать в npm как есть.
 *
 * Запуск: pnpm run build:core
 */
import esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist', 'core');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));

mkdirSync(outDir, { recursive: true });

const common = {
	bundle: true,
	charset: 'utf8',
	target: 'es2020',
	legalComments: 'none',
	logLevel: 'info'
};

await esbuild.build({
	...common,
	entryPoints: [join(root, 'src', 'core', 'index.ts')],
	format: 'esm',
	platform: 'neutral',
	outfile: join(outDir, 'rutypograph-core.mjs')
});

await esbuild.build({
	...common,
	entryPoints: [join(root, 'src', 'core', 'index.ts')],
	format: 'cjs',
	platform: 'node',
	outfile: join(outDir, 'rutypograph-core.cjs')
});

await esbuild.build({
	...common,
	entryPoints: [join(root, 'src', 'core', 'index.ts')],
	format: 'iife',
	globalName: 'RutypographCore',
	platform: 'neutral',
	outfile: join(outDir, 'rutypograph-core.iife.js')
});

const pkg = {
	name: '@rutypograph/core',
	version: manifest.version,
	description: 'Headless typography core for Russian text (no Obsidian, no dependencies).',
	license: 'MIT',
	type: 'module',
	main: './rutypograph-core.cjs',
	module: './rutypograph-core.mjs',
	exports: {
		'.': {
			import: './rutypograph-core.mjs',
			require: './rutypograph-core.cjs'
		},
		'./iife': './rutypograph-core.iife.js'
	},
	files: ['rutypograph-core.mjs', 'rutypograph-core.cjs', 'rutypograph-core.iife.js', 'README.md', 'LICENSE'],
	sideEffects: false
};
writeFileSync(join(outDir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n', 'utf8');

writeFileSync(
	join(outDir, 'README.md'),
	[
		'# @rutypograph/core',
		'',
		'Headless typography engine for Russian text — no Obsidian, no runtime dependencies.',
		'',
		'```js',
		"import { processTypographText, DEFAULT_SETTINGS } from '@rutypograph/core';",
		'',
		'const hypher = { hyphenate: (word) => [word] };',
		'const result = processTypographText(',
		'  \'Текст... и "цитата"\',',
		'  { settings: DEFAULT_SETTINGS, hypher, yoDictionary: new Map() },',
		"  { mode: 'typography-only' }",
		');',
		'console.log(result.text);',
		'```',
		'',
		'Exports: `processTypographText`, `applyPipeline`, `RULES`, `STRUCTURAL_RULES`,',
		'`PIPELINE`, `PIPELINE_TOGGLE_KEYS`, `getEffectiveSettingsForMode`, `DEFAULT_SETTINGS`.'
	].join('\n') + '\n',
	'utf8'
);

if (existsSync(join(root, 'LICENSE'))) {
	cpSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));
}

console.log(`[build:core] → ${outDir}`);
