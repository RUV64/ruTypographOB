#!/usr/bin/env node
/**
 * Отчёт по локалям (релиз 3.0, §7).
 *
 * Проверяет паритет ключей относительно `ru.json`: пропущенные/лишние ключи
 * и пустые значения. Ненулевой код выхода — если есть расхождения.
 *
 * Запуск: pnpm run i18n:report
 */
import { readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'locales');

const files = readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
const data = {};
for (const file of files) {
	data[file.replace(/\.json$/, '')] = JSON.parse(readFileSync(join(dir, file), 'utf8'));
}

const base = data.ru;
if (!base) {
	console.error('locales/ru.json не найден');
	process.exit(2);
}
const baseKeys = Object.keys(base);

console.log(`Локалей: ${files.length}, ключей в ru: ${baseKeys.length}`);

let ok = true;
for (const [locale, dict] of Object.entries(data)) {
	const keys = Object.keys(dict);
	const missing = baseKeys.filter((k) => !(k in dict));
	const extra = keys.filter((k) => !(k in base));
	const empty = keys.filter((k) => !String(dict[k]).trim());
	if (missing.length || extra.length || empty.length) ok = false;

	const parts = [`${locale}: ${keys.length}`];
	if (missing.length) parts.push(`пропущено ${missing.length}`);
	if (extra.length) parts.push(`лишних ${extra.length}`);
	if (empty.length) parts.push(`пустых ${empty.length}`);
	console.log(parts.join(', '));

	for (const k of missing.slice(0, 10)) console.log(`  - нет ключа: ${k}`);
	for (const k of extra.slice(0, 10)) console.log(`  - лишний ключ: ${k}`);
	for (const k of empty.slice(0, 10)) console.log(`  - пустое значение: ${k}`);
}

process.exit(ok ? 0 : 1);
