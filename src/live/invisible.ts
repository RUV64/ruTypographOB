/**
 * Поиск невидимых символов для подсветки в редакторе (релиз 3.0, §5;
 * расширено в 3.6).
 *
 * Чистая функция без зависимостей от CodeMirror/Obsidian — тестируется отдельно.
 * Возвращает позиции найденных символов (с учётом смещения фрагмента).
 *
 * Набор символов вынесен в таблицу `INVISIBLE_KINDS`: чтобы добавить/убрать
 * вид подсветки, поправьте её — расширение CM6 (`invisible-extension.ts`)
 * строит виджет по полям `symbol`/`title`.
 */
import { NBSP, SHY, NB_HYPHEN } from '../constants';

/**
 * Виды подсветки. Каждый невидимый символ при включённой подсветке заменяется
 * на видимый серый глиф-заменитель (см. `symbol`); кодировка глифов задана
 * таблицей `INVISIBLE_KINDS`.
 *
 *   • nbsp        — U+00A0 неразрывный пробел           → ␣ (U+2423);
 *   • shy         — U+00AD мягкий перенос               → ¬ (U+00AC);
 *   • nnbsp       — U+202F узкий неразрывный пробел      → ° (U+00B0);
 *   • nbhyphen    — U+2011 неразрывный дефис            → ⁃ (U+2043);
 *   • joiner      — U+2060 word joiner (соединитель)    → ‿ (U+203F);
 *   • zwj         — U+200D zero-width joiner            → ⛚ (U+2B1A);
 *   • paragraph   — U+2029 конец абзаца                 → ¶ (U+00B6);
 *   • linebreak   — U+2028 разрыв строки                → ↵ (U+21B5);
 *   • suspicious  — U+200B, U+200C, U+FEFF, U+200E, U+200F → � (U+FFFD).
 */
export type InvisibleKind =
	| 'nbsp'
	| 'shy'
	| 'nnbsp'
	| 'nbhyphen'
	| 'joiner'
	| 'zwj'
	| 'paragraph'
	| 'linebreak'
	| 'suspicious';

/** Описание вида подсветки: какие символы и каким глифом показывать. */
export interface InvisibleKindSpec {
	kind: InvisibleKind;
	/** Невидимые символы, относящиеся к виду. */
	chars: readonly string[];
	/** Видимый глиф-заменитель (показывается вместо невидимого символа). */
	symbol: string;
	/** Подсказка при наведении (имя символа и код-поинт). */
	title: string;
}

/**
 * Таблица «вид → символы + глиф». Порядок — только для читаемости;
 * наборы символов не пересекаются.
 */
export const INVISIBLE_KINDS: readonly InvisibleKindSpec[] = [
	{ kind: 'nbsp', chars: [NBSP], symbol: '\u2423', title: 'NBSP (U+00A0)' },
	{ kind: 'shy', chars: [SHY], symbol: '\u00AC', title: 'Soft hyphen (U+00AD)' },
	{ kind: 'nnbsp', chars: ['\u202F'], symbol: '\u00B0', title: 'NNBSP (U+202F)' },
	{ kind: 'nbhyphen', chars: [NB_HYPHEN], symbol: '\u2043', title: 'Non-breaking hyphen (U+2011)' },
	{ kind: 'joiner', chars: ['\u2060'], symbol: '\u203F', title: 'Word joiner (U+2060)' },
	{ kind: 'zwj', chars: ['\u200D'], symbol: '\u2B1A', title: 'ZWJ (U+200D)' },
	{ kind: 'paragraph', chars: ['\u2029'], symbol: '\u00B6', title: 'Paragraph separator (U+2029)' },
	{ kind: 'linebreak', chars: ['\u2028'], symbol: '\u21B5', title: 'Line separator (U+2028)' },
	{
		kind: 'suspicious',
		chars: ['\u200B', '\u200C', '\uFEFF', '\u200E', '\u200F'],
		symbol: '\uFFFD',
		title: 'Suspicious character'
	}
];

/** Вид подсветки по невидимому символу (обратная таблица для O(1)-поиска). */
const KIND_BY_CHAR = new Map<string, InvisibleKind>();
for (const spec of INVISIBLE_KINDS) {
	for (const ch of spec.chars) KIND_BY_CHAR.set(ch, spec.kind);
}

/** Диапазон невидимого символа в тексте. */
export interface InvisibleRange {
	from: number;
	to: number;
	kind: InvisibleKind;
}

/** Находит все невидимые символы в тексте (с учётом смещения `offset`). */
export function findInvisibleRanges(text: string, offset = 0): InvisibleRange[] {
	const out: InvisibleRange[] = [];
	for (let i = 0; i < text.length; i++) {
		const kind = KIND_BY_CHAR.get(text[i]);
		if (kind) out.push({ from: offset + i, to: offset + i + 1, kind });
	}
	return out;
}
