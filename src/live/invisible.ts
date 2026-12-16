/**
 * Поиск невидимых символов для подсветки в редакторе (релиз 3.0, §5).
 *
 * Чистая функция без зависимостей от CodeMirror/Obsidian — тестируется отдельно.
 * Возвращает позиции NBSP/SHY в тексте (с учётом смещения фрагмента).
 */
import { NBSP, SHY } from '../constants';

export interface InvisibleRange {
	from: number;
	to: number;
	kind: 'nbsp' | 'shy';
}

export function findInvisibleRanges(text: string, offset = 0): InvisibleRange[] {
	const out: InvisibleRange[] = [];
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === NBSP) out.push({ from: offset + i, to: offset + i + 1, kind: 'nbsp' });
		else if (ch === SHY) out.push({ from: offset + i, to: offset + i + 1, kind: 'shy' });
	}
	return out;
}
