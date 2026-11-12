import { describe, it, expect } from 'vitest';
import { convertQuotes } from '../../src/transforms/quotes';
import { run } from '../_helpers';

describe('convertQuotes', () => {
	it('одинарные "a" → «a»', () => {
		expect(run(convertQuotes, '"a"').text).toBe('«a»');
	});
	it('"привет", и ушёл → «привет», и ушёл', () => {
		expect(run(convertQuotes, 'Он сказал "привет", и ушёл.').text)
			.toBe('Он сказал «привет», и ушёл.');
	});
	it('вложенные "a "b"" → «a „b“»', () => {
		expect(run(convertQuotes, '"a "b""').text).toBe('«a „b“»');
	});
	it('уже «a» — не трогает', () => {
		expect(run(convertQuotes, '«a»').count).toBe(0);
	});
	it('уже „a“ — не трогает', () => {
		expect(run(convertQuotes, '„a“').count).toBe(0);
	});
	it('незакрытая " в абзаце — сбрасывается на \\n\\n', () => {
		const input = '"открытая\n\nследующий абзац "a"';
		const r = run(convertQuotes, input);
		expect(r.text).toContain('«a»');
	});
	it('три уровня вложенности', () => {
		expect(run(convertQuotes, '"a "b "c"" d"').text).toBe('«a „b „c““ d»');
	});
});
