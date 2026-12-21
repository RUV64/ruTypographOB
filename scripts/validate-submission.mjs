#!/usr/bin/env node
/**
 * Локальная проверка готовности к заявке в Obsidian Community Plugins.
 *
 * Что проверяет:
 *   • обязательные файлы в корне репозитория;
 *   • поля manifest.json (id, version, minAppVersion, description);
 *   • согласованность manifest.json и versions.json;
 *   • наличие собранных артефактов текущей версии в release/.
 *
 * Запуск: pnpm run submission:check (после pnpm run build)
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const errors = [];
const warnings = [];

function fail(message) {
	errors.push(message);
}

function warn(message) {
	warnings.push(message);
}

function readJson(name) {
	return JSON.parse(readFileSync(join(root, name), 'utf8'));
}

for (const name of ['README.md', 'LICENSE', 'manifest.json', 'versions.json']) {
	if (!existsSync(join(root, name))) fail(`нет обязательного файла: ${name}`);
}

const manifest = readJson('manifest.json');
const versions = readJson('versions.json');

if (!/^[a-z0-9-]+$/.test(manifest.id)) {
	fail(`manifest.id должен содержать только строчные латинские буквы, цифры и дефис: ${manifest.id}`);
}
if (manifest.id.includes('obsidian')) {
	fail('manifest.id не должен содержать "obsidian"');
}
if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) {
	fail(`manifest.version должен быть в формате x.y.z: ${manifest.version}`);
}
if (!/^\d+\.\d+\.\d+$/.test(manifest.minAppVersion)) {
	fail(`manifest.minAppVersion должен быть в формате x.y.z: ${manifest.minAppVersion}`);
}
if (manifest.description.length > 250) {
	fail(`manifest.description длиннее 250 символов: ${manifest.description.length}`);
}
if (!manifest.description.endsWith('.')) {
	fail('manifest.description должен заканчиваться точкой');
}
if (/\p{Extended_Pictographic}/u.test(manifest.description)) {
	fail('manifest.description не должен содержать эмодзи');
}
if (/obsidian/i.test(manifest.description)) {
	fail('manifest.description не должен содержать слово "Obsidian" — оно подразумевается каталогом');
}
if (versions[manifest.version] !== manifest.minAppVersion) {
	fail(
		`versions.json[${manifest.version}] должен совпадать с minAppVersion ` +
		`(${versions[manifest.version]} != ${manifest.minAppVersion})`
	);
}

const pluginDir = join(root, 'release', `rutypograph-ob-v.${manifest.version}`, 'rutypograph-ob');
for (const name of ['main.js', 'manifest.json']) {
	if (!existsSync(join(pluginDir, name))) {
		fail(`нет артефакта релиза: release/rutypograph-ob-v.${manifest.version}/rutypograph-ob/${name}`);
	}
}
if (!existsSync(join(root, 'release', `rutypograph-ob-v.${manifest.version}.zip`))) {
	warn(`нет zip-архива: release/rutypograph-ob-v.${manifest.version}.zip`);
}

// ─── Словарь ёфикатора ──────────────────────────────────────────────
// Полный словарь публикуется как asset релиза, встроенный (компактный)
// компилируется в main.js. Здесь проверяем источник — data/yo.json.
const MIN_YO_ENTRIES = 1000;
let yoCount = 0;
const yoPath = join(root, 'data', 'yo.json');
if (!existsSync(yoPath)) {
	fail('нет data/yo.json — словарь ёфикатора');
} else {
	try {
		const dict = JSON.parse(readFileSync(yoPath, 'utf8'));
		yoCount = Object.keys(dict).length;
		if (yoCount < MIN_YO_ENTRIES) fail(`data/yo.json слишком мал: ${yoCount} слов`);
	} catch (e) {
		fail(`data/yo.json не парсится: ${e.message}`);
	}
}
if (!existsSync(join(root, 'src', 'generated', 'yo-compact.ts'))) {
	fail('нет src/generated/yo-compact.ts — запустите pnpm run generate:yo');
}

console.log('Проверка заявки в Community Plugins');
console.log(`  id:      ${manifest.id}`);
console.log(`  name:    ${manifest.name}`);
console.log(`  version: ${manifest.version}`);
console.log(`  yo.json: ${yoCount} слов`);
console.log(`  repo:    ${process.env.GITHUB_REPOSITORY || 'укажите GitHub-репозиторий'}`);

for (const message of warnings) console.warn(`  warning: ${message}`);
if (errors.length > 0) {
	for (const message of errors) console.error(`  error: ${message}`);
	process.exit(1);
}

console.log('  OK: обязательные проверки пройдены');
