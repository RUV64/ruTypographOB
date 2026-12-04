/**
 * CM6-расширение: неразрушающая подсветка невидимых символов (релиз 3.0, §5).
 *
 * Показывает NBSP и SHY прямо в редакторе, не меняя текст. Работает по видимым
 * диапазонам — производительность на больших файлах не страдает.
 *
 * Включение — через модульный флаг `setInvisibleEnabled` (без Compartment):
 * ViewPlugin пересобирает декорации при каждом обновлении, поэтому смена
 * настройки применяется сразу после ближайшего обновления редактора.
 *
 * CodeMirror поставляется Obsidian и помечен external в esbuild.
 */
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { findInvisibleRanges } from './invisible';

// Инлайн-стили дублируют CSS: подсветка видна даже если styles.css не подхватился.
const MARKS = {
	nbsp: Decoration.mark({
		class: 'rutypograph-invisible-nbsp',
		attributes: { style: 'background: rgba(255, 140, 0, 0.35); border-radius: 2px;' }
	}),
	shy: Decoration.mark({
		class: 'rutypograph-invisible-shy',
		attributes: { style: 'border-bottom: 1px dashed currentColor;' }
	})
};

let enabled = false;

/** Включает/выключает подсветку (читается ViewPlugin при обновлении). */
export function setInvisibleEnabled(value: boolean): void {
	enabled = value;
}

function buildDecorations(view: EditorView): DecorationSet {
	if (!enabled) return Decoration.none;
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
			// Пересобираем на любом обновлении: так смена настройки применяется
			// без перезагрузки (main.ts шлёт пустую транзакцию при переключении).
			this.decorations = buildDecorations(update.view);
		}
	},
	{ decorations: (plugin) => plugin.decorations }
);
