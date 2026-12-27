/**
 * CM6-расширение: неразрушающая подсветка невидимых символов (релиз 3.0, §5;
 * расширено в 3.6).
 *
 * Каждый невидимый символ заменяется (только в отображении — текст документа
 * не меняется) на видимый серый глиф-заменитель из `INVISIBLE_KINDS` с мягкой
 * подсветкой: NBSP → ␣, мягкий перенос → ¬, неразрывный дефис → ⁃ и т. д.
 * Работает по видимым диапазонам — производительность на больших файлах не
 * страдает.
 *
 * Включение — через модульный флаг `setInvisibleEnabled` (без Compartment):
 * ViewPlugin пересобирает декорации при каждом обновлении, поэтому смена
 * настройки применяется сразу после ближайшего обновления редактора.
 *
 * CodeMirror поставляется Obsidian и помечен external в esbuild.
 */
import {
	Decoration, type DecorationSet, EditorView, ViewPlugin, WidgetType, type ViewUpdate
} from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { findInvisibleRanges, INVISIBLE_KINDS, type InvisibleKind } from './invisible';

/**
 * Инлайн-стиль серого глифа с мягкой подсветкой. Дублирует CSS
 * (`styles.css`), чтобы подсветка была видна, даже если CSS не подхватился.
 * Переменные темы дают серый, подстраивающийся под светлую/тёмную тему.
 */
const SYMBOL_STYLE =
	'color: var(--text-faint, #888); ' +
	'background: var(--background-modifier-hover, rgba(128, 128, 128, 0.15)); ' +
	'border-radius: 3px; padding: 0 1px;';

/**
 * Виджет-заменитель невидимого символа: показывает серый глиф с подсказкой.
 * `eq` сравнивает вид — DOM переиспользуется между одинаковыми символами.
 */
export class InvisibleWidget extends WidgetType {
	constructor(
		readonly kind: InvisibleKind,
		readonly symbol: string,
		readonly title: string
	) {
		super();
	}

	eq(other: InvisibleWidget): boolean {
		return other.kind === this.kind;
	}

	toDOM(): HTMLElement {
		const doc = typeof activeDocument !== 'undefined' ? activeDocument : document;
		const span = doc.createElement('span');
		span.className = `rutypograph-invisible rutypograph-invisible-${this.kind}`;
		span.setAttribute('style', SYMBOL_STYLE);
		span.textContent = this.symbol;
		span.title = this.title;
		span.setAttribute('aria-label', this.title);
		return span;
	}

	ignoreEvent(): boolean {
		return false;
	}
}

/** Декорация-заменитель по видам (строится один раз). */
const REPLACEMENTS = new Map<InvisibleKind, Decoration>();
for (const spec of INVISIBLE_KINDS) {
	REPLACEMENTS.set(spec.kind, Decoration.replace({
		widget: new InvisibleWidget(spec.kind, spec.symbol, spec.title)
	}));
}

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
			const deco = REPLACEMENTS.get(range.kind);
			if (deco) builder.add(range.from, range.to, deco);
		}
	}
	return builder.finish();
}

/** Расширение редактора: подсветка невидимых символов. */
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
