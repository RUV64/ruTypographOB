import { describe, it, expect } from 'vitest';
import manifest from '../manifest.json';
import { getVersionHighlights } from '../src/changelog';

/**
 * RFC 0001: окно «Что нового».
 * При выпуске новой версии нужно добавить заметки в src/changelog.ts —
 * тест не даст забыть.
 */
describe("changelog / what's new", () => {
	it('для текущей версии есть заметки в ru и en', () => {
		expect(getVersionHighlights(manifest.version, 'ru')?.length ?? 0).toBeGreaterThan(0);
		expect(getVersionHighlights(manifest.version, 'en')?.length ?? 0).toBeGreaterThan(0);
	});

	it('для be/uk используется русская версия', () => {
		expect(getVersionHighlights(manifest.version, 'be')).toEqual(getVersionHighlights(manifest.version, 'ru'));
	});

	it('неизвестная версия → undefined', () => {
		expect(getVersionHighlights('0.0.0-does-not-exist', 'ru')).toBeUndefined();
	});
});
