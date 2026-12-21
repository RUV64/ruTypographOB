#!/usr/bin/env node
/**
 * Генерация src/patterns/ru.json из TeX-паттернов hyph-ru.tex.
 *
 * Источник: https://github.com/hyphenation/tex-hyphen (MIT-подобная лицензия).
 *
 * Формат .tex:
 *   \patterns{
 *     а1б б1в в1г
 *     ...
 *   }
 *
 * Парсинг в формат vendor-Hypher:
 *   { 'аб': [0, 1, 0], 'бв': [0, 1, 0], ... }
 *
 * Запуск:
 *   curl -o /tmp/hyph-ru.tex https://raw.githubusercontent.com/hyphenation/tex-hyphen/master/hyph-utf8/tex/generic/hyph-utf8/patterns/tex/hyph-ru.tex
 *   node scripts/generate-patterns.mjs /tmp/hyph-ru.tex
 *
 * Или одной командой:
 *   pnpm run patterns:generate
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const TEX_PATH = process.argv[2] || '/tmp/hyph-ru.tex';
const OUT_PATH = join(ROOT, 'src', 'patterns', 'ru.json');

if (!existsSync(TEX_PATH)) {
	console.error(`[generate-patterns] Не найден .tex: ${TEX_PATH}`);
	console.error('[generate-patterns] Скачать:');
	console.error('  curl -o /tmp/hyph-ru.tex https://raw.githubusercontent.com/hyphenation/tex-hyphen/master/hyph-utf8/tex/generic/hyph-utf8/patterns/tex/hyph-ru.tex');
	process.exit(1);
}

const tex = readFileSync(TEX_PATH, 'utf-8');

// Извлекаем блок \patterns{ ... } (может быть многострочный).
const match = tex.match(/\\patterns\{([\s\S]*?)\}/);
if (!match) {
	console.error('[generate-patterns] Не найден блок \\patterns{...}');
	process.exit(1);
}

// Разделители: пробелы, переводы строк, табы.
const rawPatterns = match[1].split(/\s+/).filter(Boolean);

// Парсим каждый TeX-паттерн в { letters, points }.
const patterns = {};
let skipped = 0;
for (const p of rawPatterns) {
	const letters = [];
	const points = [0];
	let valid = true;
	for (const c of p) {
		if (/[0-9]/.test(c)) {
			points[points.length - 1] = parseInt(c, 10);
		} else {
			letters.push(c);
			points.push(0);
		}
	}
	if (letters.length === 0 || !valid) {
		skipped++;
		continue;
	}
	patterns[letters.join('')] = points;
}

// Извлекаем \lefthyphenmin и \righthyphenmin, если заданы.
const leftMatch = tex.match(/\\lefthyphenmin\s*=\s*(\d+)/);
const rightMatch = tex.match(/\\righthyphenmin\s*=\s*(\d+)/);
const leftmin = leftMatch ? parseInt(leftMatch[1], 10) : 2;
const rightmin = rightMatch ? parseInt(rightMatch[1], 10) : 2;

const result = { patterns, leftmin, rightmin };
writeFileSync(OUT_PATH, JSON.stringify(result, null, 0), 'utf-8');

console.log(`[generate-patterns] ${Object.keys(patterns).length} паттернов → ${OUT_PATH}`);
console.log(`[generate-patterns] leftmin=${leftmin}, rightmin=${rightmin}`);
if (skipped > 0) console.log(`[generate-patterns] пропущено ${skipped} невалидных`);
