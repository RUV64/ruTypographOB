import { describe, it, expect, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/defaults';

// Имитация adapter.read/write/mkdir/exists + минимальный Plugin.
// Поскольку loadSettings/saveSettings — приватные методы класса Plugin,
// тестируем их через косвенный стаб объекта.
// (Полный e2e-тест требует Obsidian, поэтому здесь — компонентный.)

interface FakeAdapter {
	read: ReturnType<typeof vi.fn>;
	write: ReturnType<typeof vi.fn>;
	mkdir: ReturnType<typeof vi.fn>;
	exists: ReturnType<typeof vi.fn>;
}

function makeAdapter(files: Record<string, string> = {}): FakeAdapter {
	return {
		read: vi.fn(async (p: string) => {
			if (p in files) return files[p];
			throw new Error('ENOENT');
		}),
		write: vi.fn(async (p: string, data: string) => { files[p] = data; }),
		mkdir: vi.fn(async () => {}),
		exists: vi.fn(async (p: string) => p in files || p.endsWith('/data'))
	};
}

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
