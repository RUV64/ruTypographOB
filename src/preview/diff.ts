/**
 * Построчный и пословный diff для превью (RFC 0001, Фаза 3b).
 *
 * Чистые функции без зависимостей и DOM — легко тестируются.
 * Для больших файлов есть защита от квадратичной сложности: если
 * произведение длин слишком велико, используется простое сравнение
 * «строка к строке» (как было в v1).
 */

/** Фрагмент строки: изменённый или нет (для пословной подсветки). */
export interface Segment {
	text: string;
	changed: boolean;
}

/** Строка diff: либо одинаковая, либо изменённая пара «было/стало». */
export interface DiffRow {
	kind: 'same' | 'change';
	beforeNo: number | null;
	afterNo: number | null;
	before: string;
	after: string;
	beforeSegments?: Segment[];
	afterSegments?: Segment[];
}

/** Строка представления: либо строка diff, либо пропуск неизменённых строк. */
export type DiffViewRow = DiffRow | { kind: 'gap'; count: number };

const MAX_CELLS = 1_000_000; // ~1000×1000 строк — предел для LCS

/** Классический LCS → последовательность операций. */
function lcsOps(a: string[], b: string[]): Array<{ type: 'same' | 'del' | 'ins'; a?: string; b?: string }> {
	const n = a.length;
	const m = b.length;
	if (n * m > MAX_CELLS) {
		const simple: Array<{ type: 'same' | 'del' | 'ins'; a?: string; b?: string }> = [];
		for (let i = 0; i < a.length; i++) {
			if (a[i] === b[i]) simple.push({ type: 'same', a: a[i], b: b[i] });
			else simple.push({ type: 'del', a: a[i] });
		}
		for (let i = a.length; i < b.length; i++) simple.push({ type: 'ins', b: b[i] });
		return simple;
	}

	// dp[i][j] — длина LCS для a[i:], b[j:]
	const dp: number[][] = Array.from({ length: n + 1 }, () => Array.from({ length: m + 1 }, () => 0));
	for (let i = n - 1; i >= 0; i--) {
		for (let j = m - 1; j >= 0; j--) {
			dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
		}
	}

	const ops: Array<{ type: 'same' | 'del' | 'ins'; a?: string; b?: string }> = [];
	let i = 0;
	let j = 0;
	while (i < n && j < m) {
		if (a[i] === b[j]) {
			ops.push({ type: 'same', a: a[i], b: b[j] });
			i++;
			j++;
		} else if (dp[i + 1][j] >= dp[i][j + 1]) {
			ops.push({ type: 'del', a: a[i] });
			i++;
		} else {
			ops.push({ type: 'ins', b: b[j] });
			j++;
		}
	}
	while (i < n) ops.push({ type: 'del', a: a[i++] });
	while (j < m) ops.push({ type: 'ins', b: b[j++] });
	return ops;
}

/** Пословный diff двух строк (пробелы сохраняются как отдельные токены). */
export function wordDiff(before: string, after: string): { before: Segment[]; after: Segment[] } {
	const tokenize = (s: string): string[] => s.split(/(\s+)/).filter((t) => t !== '');
	const a = tokenize(before);
	const b = tokenize(after);

	const ops = lcsOps(a, b);
	const beforeSegments: Segment[] = [];
	const afterSegments: Segment[] = [];

	const push = (list: Segment[], text: string, changed: boolean): void => {
		const last = list[list.length - 1];
		if (last && last.changed === changed) last.text += text;
		else list.push({ text, changed });
	};

	for (const op of ops) {
		if (op.type === 'same') {
			push(beforeSegments, op.a ?? '', false);
			push(afterSegments, op.b ?? '', false);
		} else if (op.type === 'del') {
			push(beforeSegments, op.a ?? '', true);
		} else {
			push(afterSegments, op.b ?? '', true);
		}
	}
	return { before: beforeSegments, after: afterSegments };
}

/** Построчный diff (изменённые пары получают пословную подсветку). */
export function diffLines(before: string, after: string): DiffRow[] {
	const a = before.split('\n');
	const b = after.split('\n');
	const ops = lcsOps(a, b);

	const rows: DiffRow[] = [];
	let beforeNo = 1;
	let afterNo = 1;
	let i = 0;

	while (i < ops.length) {
		const op = ops[i];
		if (op.type === 'same') {
			rows.push({ kind: 'same', beforeNo, afterNo, before: op.a ?? '', after: op.b ?? '' });
			beforeNo++;
			afterNo++;
			i++;
			continue;
		}
		// Собираем блок удалений и вставок — пары превращаем в «change».
		const dels: string[] = [];
		const inss: string[] = [];
		while (i < ops.length && ops[i].type !== 'same') {
			if (ops[i].type === 'del') dels.push(ops[i].a ?? '');
			else inss.push(ops[i].b ?? '');
			i++;
		}
		const pairs = Math.max(dels.length, inss.length);
		for (let p = 0; p < pairs; p++) {
			const hasBefore = p < dels.length;
			const hasAfter = p < inss.length;
			const bLine = hasBefore ? dels[p] : '';
			const aLine = hasAfter ? inss[p] : '';
			const segments = hasBefore && hasAfter ? wordDiff(bLine, aLine) : undefined;
			rows.push({
				kind: 'change',
				beforeNo: hasBefore ? beforeNo : null,
				afterNo: hasAfter ? afterNo : null,
				before: bLine,
				after: aLine,
				beforeSegments: segments?.before,
				afterSegments: segments?.after
			});
			if (hasBefore) beforeNo++;
			if (hasAfter) afterNo++;
		}
	}
	return rows;
}

/**
 * Сворачивает длинные участки неизменённых строк, оставляя контекст
 * вокруг изменений.
 */
export function withContext(rows: DiffRow[], context = 2): DiffViewRow[] {
	const changedIndexes = rows.map((r, i) => (r.kind === 'change' ? i : -1)).filter((i) => i >= 0);
	if (changedIndexes.length === 0) return rows;

	const keep = new Set<number>();
	for (const index of changedIndexes) {
		for (let i = Math.max(0, index - context); i <= Math.min(rows.length - 1, index + context); i++) {
			keep.add(i);
		}
	}

	const view: DiffViewRow[] = [];
	let gap = 0;
	for (let i = 0; i < rows.length; i++) {
		if (keep.has(i)) {
			if (gap > 0) {
				view.push({ kind: 'gap', count: gap });
				gap = 0;
			}
			view.push(rows[i]);
		} else {
			gap++;
		}
	}
	if (gap > 0) view.push({ kind: 'gap', count: gap });
	return view;
}

/** Индексы изменённых строк (для навигации «предыдущее/следующее»). */
export function changedRowIndexes(rows: DiffRow[]): number[] {
	return rows.map((r, i) => (r.kind === 'change' ? i : -1)).filter((i) => i >= 0);
}
