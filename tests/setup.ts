/**
 * Общий setup для тестов.
 *
 * Пакетная обработка берёт `require` со свойства глобального объекта (в
 * десктоп-приложении Obsidian его выставляет Electron — `window.require`).
 * В тестовом окружении Node такого свойства нет, поэтому эмулируем его.
 */
import { createRequire } from 'node:module';

const g = globalThis as { require?: unknown };
if (!g.require) {
	g.require = createRequire(import.meta.url);
}
