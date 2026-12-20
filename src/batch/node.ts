/**
 * Доступ к встроенным модулям Node в пакетной обработке (только десктоп).
 *
 * `require` берём со свойства `window` — в десктоп-приложении Obsidian его
 * выставляет Electron (`window.require`), в тестах его подставляет tests/setup.ts.
 * Свободный `require(...)` не пишем намеренно: проверки каталога Obsidian
 * запрещают `require()`-стиль (`@typescript-eslint/no-require-imports`), а
 * обращение к встроенным модулям разрешают только под `Platform.isDesktop`
 * (`obsidianmd/no-nodejs-modules`) — этот guard здесь и стоит.
 * `globalThis` тоже не используем: правило `obsidianmd/no-global-this`
 * требует `window`/`activeWindow` (совместимость с popout-окнами).
 */
import { Platform } from 'obsidian';

interface RequireCapable {
	require?: (id: string) => unknown;
}

/** Загружает встроенный модуль Node; вне десктоп-приложения — ошибка. */
export function nodeRequire<T>(id: string): T {
	if (!Platform.isDesktop) throw new Error('Batch processing is available on desktop only.');
	const req = (window as unknown as RequireCapable).require;
	if (!req) throw new Error('Node require() is unavailable.');
	return req(id) as T;
}
