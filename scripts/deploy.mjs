#!/usr/bin/env node
/**
 * Деплой собранного плагина в vault Obsidian.
 *
 * Что делает:
 *   • берёт release/rutypograph-ob-v.<version>/rutypograph-ob/{main.js, manifest.json, data/, styles.css?}
 *   • копирует в <vault>/.obsidian/plugins/rutypograph-ob/
 *   • сохраняет data/ (пользовательский yo.json) — не удаляет;
 *   • main.js/manifest.json/styles.css — перезаписывает целиком.
 * Локали не копируются: они скомпилированы в main.js.
 *
 * Путь к vault:
 *   1. Переменная окружения OBSIDIAN_VAULT (если задана).
 *   2. Дефолт: ~/Документы/vaultexport (настройте под себя).
 *
 * ВАЖНО: если vault не найден — скрипт завершается успешно
 * (exit 0) с предупреждением. Это позволяет:
 *   • pnpm run build работать на CI (где нет Obsidian vault);
 *   • работать на других машинах без настройки OBSIDIAN_VAULT;
 *   • не блокировать сборку из-за отсутствия целевой папки.
 *
 * Если нужно ЖЁСТКОЕ падение — задайте REQUIRE_VAULT=1.
 */
import { existsSync, cpSync, mkdirSync, rmSync, readFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const VAULT_PATH =
	process.env.OBSIDIAN_VAULT ||
	join(homedir(), 'Документы', 'vaultexport');

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const PLUGIN_ID = 'rutypograph-ob';
const SRC = join('release', `rutypograph-ob-v.${manifest.version}`, PLUGIN_ID);
const DEST = join(VAULT_PATH, '.obsidian', 'plugins', PLUGIN_ID);
const REQUIRE_VAULT = process.env.REQUIRE_VAULT === '1';

// ─── Проверка источника сборки ────────────────────────────────────────
if (!existsSync(SRC)) {
	console.error(`[deploy] Сборка не найдена: ${SRC}`);
	console.error('[deploy] Сначала: pnpm run build');
	process.exit(1);
}

// ─── Проверка vault ───────────────────────────────────────────────────
if (!existsSync(VAULT_PATH)) {
	const msg = `[deploy] Vault не найден: ${VAULT_PATH}`;
	if (REQUIRE_VAULT) {
		console.error(msg);
		console.error('[deploy] Задайте OBSIDIAN_VAULT=/path/to/vault');
		process.exit(1);
	}
	console.warn(msg);
	console.warn('[deploy] Пропускаю деплой (release/ готов — можно скопировать вручную).');
	console.warn('[deploy] Чтобы задать путь: OBSIDIAN_VAULT=/path/to/vault pnpm run deploy');
	process.exit(0);
}

// ─── Копирование ──────────────────────────────────────────────────────
mkdirSync(DEST, { recursive: true });

// Файлы, которые перезаписываются целиком (удаляются и копируются заново).
const REPLACE = ['main.js', 'manifest.json', 'styles.css'];

// data/ — специальный случай: если у пользователя уже есть data/yo.json,
// не удаляем — иначе потеряет свой словарь ёфикатора. Копируем поверх.
const PRESERVE = ['data'];

for (const item of REPLACE) {
	const srcItem = join(SRC, item);
	const destItem = join(DEST, item);
	if (!existsSync(srcItem)) continue;

	if (existsSync(destItem)) {
		rmSync(destItem, { recursive: true, force: true });
	}
	cpSync(srcItem, destItem, { recursive: true });
	console.log(`[deploy] ${item} → ${destItem}`);
}

for (const item of PRESERVE) {
	const srcItem = join(SRC, item);
	const destItem = join(DEST, item);
	if (!existsSync(srcItem)) continue;

	// Не удаляем существующее — просто копируем поверх.
	cpSync(srcItem, destItem, { recursive: true });
	console.log(`[deploy] ${item} → ${destItem} (сохранён)`);
}

console.log('');
console.log(`[deploy] ✔ ${PLUGIN_ID} → ${DEST}`);
console.log('[deploy] В Obsidian: Ctrl+P → Reload app without saving');
