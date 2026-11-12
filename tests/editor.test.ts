import { describe, it, expect, vi } from 'vitest';
import { replaceEditorContent } from '../src/editor';

function makeEditor(content: string) {
	const lines = content.split('\n');
	return {
		lineCount: () => lines.length,
		getLine: (n: number) => lines[n] ?? '',
		replaceRange: vi.fn()
	} as any;
}

describe('replaceEditorContent', () => {
	it('вызывает replaceRange с полным диапазоном (0,0)→(last,lastCh)', () => {
		const editor = makeEditor('abc\ndef');
		replaceEditorContent(editor, 'new');
		expect(editor.replaceRange).toHaveBeenCalledWith(
			'new',
			{ line: 0, ch: 0 },
			{ line: 1, ch: 3 }
		);
	});

	it('одна строка', () => {
		const editor = makeEditor('hello');
		replaceEditorContent(editor, 'x');
		expect(editor.replaceRange).toHaveBeenCalledWith(
			'x',
			{ line: 0, ch: 0 },
			{ line: 0, ch: 5 }
		);
	});

	it('пустой файл (getLine вернул "")', () => {
		const editor = {
			lineCount: () => 1,
			getLine: () => '',
			replaceRange: vi.fn()
		} as any;
		replaceEditorContent(editor, 'x');
		expect(editor.replaceRange).toHaveBeenCalledWith(
			'x',
			{ line: 0, ch: 0 },
			{ line: 0, ch: 0 }
		);
	});

	it('getLine вернул null — не падает', () => {
		const editor = {
			lineCount: () => 1,
			getLine: () => null,
			replaceRange: vi.fn()
		} as any;
		replaceEditorContent(editor, 'x');
		expect(editor.replaceRange).toHaveBeenCalledWith(
			'x',
			{ line: 0, ch: 0 },
			{ line: 0, ch: 0 }
		);
	});
});
