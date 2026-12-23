/**
 * Общий setup для тестов.
 *
 * Пакетная обработка берёт `require` со свойства `window` (в десктоп-приложении
 * Obsidian его выставляет Electron — `window.require`). В тестовом окружении
 * Node `window` нет, поэтому делаем его псевдонимом `globalThis` и кладём туда
 * `require` из ESM-контекста.
 */
import { createRequire } from 'node:module';

interface WindowLike {
	require?: unknown;
}

const g = globalThis as { window?: WindowLike };
if (!g.window) g.window = globalThis as unknown as WindowLike;

const win = g.window;
if (!win.require) win.require = createRequire(import.meta.url);
