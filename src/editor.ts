/**
 * Безопасная замена содержимого редактора.
 *
 * Проблема editor.setValue(): он сбрасывает undo-стек Obsidian.
 * Пользователь применил типографику к заметке на 1000 строк — и не может
 * откатить через Ctrl+Z. Приходится вручную вспоминать, что изменилось.
 *
 * Решение: replaceRange() с полным диапазоном (0,0) → (lastLine,lastCh).
 * Obsidian регистрирует это как одну операцию — Ctrl+Z откатывает
 * всю замену целиком, как единое действие.
 *
 * Дополнительно: replaceRange() не сбрасывает позицию курсора
 * (в отличие от setValue), хотя после значительных изменений курсор
 * всё равно нужно восстановить вручную — это делает typography.ts.
 */
import type { Editor } from 'obsidian';

export function replaceEditorContent(editor: Editor, newText: string): void {
	const lastLine = editor.lineCount() - 1;
	// getLine может вернуть null для пустого файла в некоторых версиях
	// Obsidian. ?? '' защищает от падения.
	const lastCh = (editor.getLine(lastLine) ?? '').length;

	editor.replaceRange(
		newText,
		{ line: 0, ch: 0 },
		{ line: lastLine, ch: lastCh }
	);
}
