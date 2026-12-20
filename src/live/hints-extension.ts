/**
 * CM6-расширение: неразрушающие подсказки типографики (релиз 3.3, §5).
 *
 * Подсвечивает места, которые типографика изменила бы, НЕ меняя текст.
 * Работает по видимым диапазонам, защищённые строки (код/формулы/frontmatter)
 * пропускает. Включение — модульным флагом `setHintsEnabled`; преобразование
 * строки передаётся снаружи (`setHintsTransformer`), чтобы расширение не
 * зависело от плагина/Obsidian.
 *
 * CodeMirror поставляется Obsidian и помечен external в esbuild.
 */
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { ProtectedLinesCache } from '../live-protect';
import { findChangedSpan } from './hints';

// Инлайн-стиль дублирует CSS: подсветка видна, даже если styles.css не подхватился.
const HINT_MARK = Decoration.mark({
	class: 'rutypograph-hint',
	attributes: { style: 'border-bottom: 1px dashed var(--interactive-accent);' }
});

let enabled = false;
let transformLine: ((text: string) => string) | null = null;
const protectedCache = new ProtectedLinesCache();

/** Включает/выключает подсказки (читается ViewPlugin при обновлении). */
export function setHintsEnabled(value: boolean): void {
	enabled = value;
}

/** Задаёт преобразование строки (обычно — однострочный проход типографики). */
export function setHintsTransformer(fn: ((text: string) => string) | null): void {
	transformLine = fn;
}

function buildDecorations(view: EditorView): DecorationSet {
	if (!enabled || !transformLine) return Decoration.none;

	const protectedLines = protectedCache.get(view.state.doc.toString());
	const builder = new RangeSetBuilder<Decoration>();
	let lastLine = 0;
	for (const { from, to } of view.visibleRanges) {
		const first = view.state.doc.lineAt(from).number;
		const last = view.state.doc.lineAt(to).number;
		for (let n = first; n <= last; n++) {
			if (n <= lastLine) continue; // диапазоны могут пересекаться на границе
			lastLine = n;
			const line = view.state.doc.line(n);
			// protectedLines — 0-based, номера строк CM6 — 1-based.
			if (!line.text || protectedLines.has(n - 1)) continue;
			const span = findChangedSpan(line.text, transformLine(line.text));
			if (span) builder.add(line.from + span.from, line.from + span.to, HINT_MARK);
		}
	}
	return builder.finish();
}

/** Расширение редактора: подсветка кандидатов типографики. */
export const typographyHintsExtension = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;

		constructor(view: EditorView) {
			this.decorations = buildDecorations(view);
		}

		update(update: ViewUpdate) {
			this.decorations = buildDecorations(update.view);
		}
	},
	{ decorations: (plugin) => plugin.decorations }
);
