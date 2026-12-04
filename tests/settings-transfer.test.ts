import { describe, it, expect } from 'vitest';
import { exportSettings, parseImportedSettings } from '../src/settings-transfer';
import { DEFAULT_SETTINGS } from '../src/defaults';

/**
 * §3 (релиз 3.0): импорт/экспорт настроек.
 */
describe('импорт/экспорт настроек', () => {
	it('экспорт → импорт: полный круг', () => {
		const json = exportSettings(DEFAULT_SETTINGS);
		const result = parseImportedSettings(json);
		expect(result.error).toBeNull();
		expect(result.values).toEqual(DEFAULT_SETTINGS);
	});

	it('неизвестные ключи отбрасываются', () => {
		const result = parseImportedSettings('{"enableQuotes": true, "zzz": 1}');
		expect(result.values).toEqual({ enableQuotes: true });
		expect(result.unknown).toEqual(['zzz']);
	});

	it('несовпадение типа отбрасывается', () => {
		const result = parseImportedSettings('{"enableQuotes": "yes"}');
		expect(result.values).toEqual({});
		expect(result.incompatible).toEqual(['enableQuotes']);
	});

	it('битый JSON → error=json', () => {
		expect(parseImportedSettings('{oops').error).toBe('json');
	});

	it('не объект → error=shape', () => {
		expect(parseImportedSettings('[1,2]').error).toBe('shape');
	});
});
