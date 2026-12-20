#!/usr/bin/env node
/**
 * Ревью снапшотов: сравнить `tests/__snapshots__/*.snap` с версией из git HEAD
 * и показать читаемый построчный diff по каждому изменённому кейсу.
 *
 * Зачем отдельный инструмент: снапшоты — это выходы пайплайна (часто с
 * невидимыми символами NBSP/SHY), и обычный git-diff по `.snap` читать тяжело:
 * изменения размазаны по экранированным строкам. Здесь — разбор по кейсам,
 * построчный diff и аннотация невидимых символов.
 *
 * Запуск: npm run snapshots:review   (или node scripts/review-snapshots.mjs)
 * Флаг:   --no-annotate — не помечать невидимые символы тегами.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const DIR = 'tests/__snapshots__';
const annotate = !process.argv.includes('--no-annotate');

function git(args) {
	try {
		return execFileSync('git', args, { encoding: 'utf8' });
	} catch {
		return null;
	}
}

/** Разбирает .snap в Map: имя кейса → тело снапшота. */
function parseSnapshots(text) {
	const map = new Map();
	const re = /exports\[`((?:[^`\\]|\\.)*)`\]\s*=\s*`([\s\S]*?)`;/g;
	let m;
	while ((m = re.exec(text))) map.set(m[1], m[2]);
	return map;
}

/** Помечает невидимые символы тегами, чтобы их было видно в терминале. */
function markInvisible(line) {
	if (!annotate) return line;
	return line
		.replace(/\u00A0/g, '{NBSP}')
		.replace(/\u202F/g, '{NNBSP}')
		.replace(/\u2009/g, '{THINSP}')
		.replace(/\u200B/g, '{ZWSP}')
		.replace(/\u00AD/g, '{SHY}')
		.replace(/\u2011/g, '{NBHY}');
}

/** Простейший построчный LCS-diff (с ограничением по размеру). */
function lineDiff(oldText, newText) {
	const a = oldText.length ? oldText.split('\n') : [];
	const b = newText.length ? newText.split('\n') : [];
	if (a.length * b.length > 4_000_000) {
		return [
			'  (diff слишком большой — показано начало)',
			`- ${markInvisible(a[0] ?? '')}`,
			`+ ${markInvisible(b[0] ?? '')}`
		];
	}
	const n = a.length;
	const m = b.length;
	const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
	for (let i = n - 1; i >= 0; i--) {
		for (let j = m - 1; j >= 0; j--) {
			dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
		}
	}
	const out = [];
	let i = 0;
	let j = 0;
	while (i < n && j < m) {
		if (a[i] === b[j]) {
			out.push('  ' + markInvisible(a[i]));
			i++;
			j++;
		} else if (dp[i + 1][j] >= dp[i][j + 1]) {
			out.push('- ' + markInvisible(a[i]));
			i++;
		} else {
			out.push('+ ' + markInvisible(b[j]));
			j++;
		}
	}
	while (i < n) out.push('- ' + markInvisible(a[i++]));
	while (j < m) out.push('+ ' + markInvisible(b[j++]));
	return out;
}

const changed = (git(['diff', '--name-only', 'HEAD', '--', DIR]) || '')
	.split('\n')
	.map((s) => s.trim())
	.filter(Boolean);

if (changed.length === 0) {
	console.log('Снапшоты не изменились относительно git HEAD.');
	process.exit(0);
}

for (const file of changed) {
	if (!existsSync(file)) {
		console.log(`\n### ${file} — удалён`);
		continue;
	}
	const oldText = git(['show', `HEAD:${file}`]) ?? '';
	const newText = readFileSync(file, 'utf8');
	const oldMap = parseSnapshots(oldText);
	const newMap = parseSnapshots(newText);

	let printedHeader = false;
	for (const key of new Set([...oldMap.keys(), ...newMap.keys()])) {
		const o = oldMap.get(key);
		const v = newMap.get(key);
		if (o === v) continue;
		if (!printedHeader) {
			console.log(`\n### ${file}`);
			printedHeader = true;
		}
		if (o === undefined) {
			console.log(`\n  + добавлен кейс: ${key}`);
		} else if (v === undefined) {
			console.log(`\n  - удалён кейс: ${key}`);
		} else {
			console.log(`\n  ~ ${key}`);
			for (const line of lineDiff(o, v)) console.log('    ' + line);
		}
	}
}
console.log('');
