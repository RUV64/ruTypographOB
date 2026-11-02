import type { Editor } from 'obsidian';

/**
 * Заменяет всё содержимое редактора, сохраняя undo-стек.
 * В отличие от editor.setValue(), replaceRange() с полным диапазоном
 * оставляет историю в виде одной операции «заменили весь текст».
 */
export function replaceEditorContent(editor: Editor, newText: string): void {
	const lastLine = editor.lineCount() - 1;
	const lastCh = (editor.getLine(lastLine) ?? '').length;
	editor.replaceRange(
		newText,
		{ line: 0, ch: 0 },
		{ line: lastLine, ch: lastCh }
	);
}
