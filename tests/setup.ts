/**
 * Общий setup для тестов.
 *
 * Пакетная обработка берёт `require` со свойства `window` (в десктоп-приложении
 * Obsidian его выставляет Electron — `window.require`). В тестовом окружении
 * Node `window` нет, поэтому делаем его псевдонимом `globalThis` и кладём туда
 * `require` из ESM-контекста.
 */
import { createRequire } from 'node:module';
import { createFragment } from './_mocks/obsidian';

interface WindowLike {
	require?: unknown;
}

const g = globalThis as unknown as { window?: WindowLike; createFragment?: unknown };
if (!g.window) g.window = globalThis as unknown as WindowLike;
if (!g.createFragment) g.createFragment = createFragment;

const win = g.window;
if (!win.require) win.require = createRequire(import.meta.url);
