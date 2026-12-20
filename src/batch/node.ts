/**
 * Доступ к встроенным модулям Node в пакетной обработке (только десктоп).
 *
 * `require` берём как свойство глобального объекта — в десктоп-приложении его
 * выставляет Electron (`window.require`), в тестах — окружение Node. Свободный
 * `require(...)` не пишем намеренно: проверки каталога Obsidian запрещают
 * `require()`-стиль (`@typescript-eslint/no-require-imports`), а обращение к
 * встроенным модулям разрешают только под `Platform.isDesktop`
 * (`obsidianmd/no-nodejs-modules`) — этот guard здесь и стоит.
 */
import { Platform } from 'obsidian';

interface RequireCapable {
	require?: (id: string) => unknown;
}

/** Загружает встроенный модуль Node; вне десктоп-приложения — ошибка. */
export function nodeRequire<T>(id: string): T {
	if (!Platform.isDesktop) throw new Error('Batch processing is available on desktop only.');
	const req = (globalThis as RequireCapable).require;
	if (!req) throw new Error('Node require() is unavailable.');
	return req(id) as T;
}
