/**
 * CM6-расширение: неразрушающая подсветка невидимых символов (релиз 3.0, §5).
 *
 * Показывает NBSP (фон) и SHY (подчёркивание) прямо в редакторе, не меняя текст.
 * Работает по видимым диапазонам — производительность на больших файлах не страдает.
 *
 * CodeMirror поставляется Obsidian и помечен external в esbuild (нулевые рантайм-зависимости).
 */
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { findInvisibleRanges } from './invisible';

const MARKS = {
	nbsp: Decoration.mark({ class: 'rutypograph-invisible-nbsp' }),
	shy: Decoration.mark({ class: 'rutypograph-invisible-shy' })
};

function buildDecorations(view: EditorView): DecorationSet {
	const builder = new RangeSetBuilder<Decoration>();
	for (const { from, to } of view.visibleRanges) {
		for (const range of findInvisibleRanges(view.state.doc.sliceString(from, to), from)) {
			builder.add(range.from, range.to, MARKS[range.kind]);
		}
	}
	return builder.finish();
}

/** Расширение редактора: подсветка NBSP/SHY. */
export const invisibleCharsExtension = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;

		constructor(view: EditorView) {
			this.decorations = buildDecorations(view);
		}

		update(update: ViewUpdate) {
			if (update.docChanged || update.viewportChanged) {
				this.decorations = buildDecorations(update.view);
			}
		}
	},
	{ decorations: (plugin) => plugin.decorations }
);
