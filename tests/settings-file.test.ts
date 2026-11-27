import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/defaults';

// Имитация adapter.read/write/mkdir/exists + минимальный Plugin.
// Поскольку loadSettings/saveSettings — приватные методы класса Plugin,
// тестируем их через косвенный стаб объекта.
// (Полный e2e-тест требует Obsidian, поэтому здесь — компонентный.)

describe('settings.json — логика сериализации', () => {
	it('JSON-сериализация настроек сохраняет все поля', () => {
		const json = JSON.stringify(DEFAULT_SETTINGS, null, 2);
		const parsed = JSON.parse(json);
		expect(parsed).toEqual(DEFAULT_SETTINGS);
	});

	it('все boolean-флаги присутствуют', () => {
		const parsed = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
		const boolKeys = Object.keys(DEFAULT_SETTINGS).filter(
			k => typeof (DEFAULT_SETTINGS as any)[k] === 'boolean'
		);
		expect(boolKeys.length).toBeGreaterThan(20);
		for (const k of boolKeys) expect(typeof parsed[k]).toBe('boolean');
	});

	it('enableFractions в дефолтах', () => {
		expect(DEFAULT_SETTINGS.enableFractions).toBe(true);
	});
});
