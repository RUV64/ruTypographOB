#!/usr/bin/env node
/**
 * Генератор шаблона новой локали (релиз 3.0, §7).
 *
 * Создаёт `locales/<locale>.json` со всеми ключами из `ru.json`; значения
 * берутся из `en.json` как заготовка (паритет плейсхолдеров сохраняется).
 * Дальше остаётся перевести строки и подключить локаль в коде.
 *
 * Запуск: pnpm run i18n:template -- pl
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const locale = (process.argv[2] || '').trim();

if (!locale) {
	console.error('Использование: pnpm run i18n:template -- <locale>   (например, pl)');
	process.exit(2);
}
if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(locale)) {
	console.error(`Похоже, это не код локали: «${locale}» (ожидается, например, pl или pt-BR)`);
	process.exit(2);
}

const outPath = join(root, 'locales', `${locale}.json`);
if (existsSync(outPath)) {
	console.error(`Файл locales/${locale}.json уже существует.`);
	process.exit(1);
}

const ru = JSON.parse(readFileSync(join(root, 'locales', 'ru.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(root, 'locales', 'en.json'), 'utf8'));

const out = {};
for (const key of Object.keys(ru)) out[key] = en[key] ?? ru[key] ?? '';

writeFileSync(outPath, JSON.stringify(out, null, '\t') + '\n', 'utf8');

const ident = locale.replace(/[^a-zA-Z0-9]/g, '');
console.log(`Создан locales/${locale}.json — ${Object.keys(out).length} ключей (заготовка из en).`);
console.log('');
console.log('Дальше подключите локаль (src/i18n/index.ts и сопутствующее):');
console.log(`  1) import ${ident}Bundled from '../../locales/${locale}.json';`);
console.log(`  2) добавьте '${locale}' в тип Locale и в объект bundled;`);
console.log(`  3) добавьте нативное имя в nativeName();`);
console.log(`  4) при необходимости — в STORED_LOCALE_MAP и NAV_LOCALE_PREFIXES;`);
console.log('  5) добавьте локаль в tests (rules-i18n.test.ts, i18n.test.ts) и `pnpm run i18n:report`.');
