import { describe, it, expect, beforeEach } from 'vitest';
import {
	typographyHintsExtension, setHintsEnabled, setHintsTransformer
} from '../src/live/hints-extension';
import { invisibleCharsExtension, setInvisibleEnabled } from '../src/live/invisible-extension';

/**
 * Интеграционные тесты CM6-расширений: поддельный EditorView с минимумом
 * методов, которые нужны buildDecorations. Реальный DOM/редактор не нужен.
 */
function makeView(lines: string[]) {
	const text = lines.join('\n');
	const starts: number[] = [];
	let offset = 0;
	for (const line of lines) { starts.push(offset); offset += line.length + 1; }

	const lineIndexAt = (pos: number): number => {
		let index = 0;
		for (let i = 0; i < starts.length; i++) if (starts[i] <= pos) index = i;
		return index;
	};

	return {
		visibleRanges: [{ from: 0, to: text.length }],
		state: {
			doc: {
				toString: () => text,
				length: text.length,
				lineAt: (pos: number) => ({ number: lineIndexAt(pos) + 1 }),
				line: (n: number) => ({ text: lines[n - 1] ?? '', from: starts[n - 1] ?? 0 }),
				sliceString: (from: number, to: number) => text.slice(from, to)
			}
		}
	} as any;
}

/** Создаёт плагин из Extension-обёртки (ViewPlugin.fromClass). */
function instantiate(extension: any, view: any): any {
	return extension.create(view);
}

beforeEach(() => {
	setHintsEnabled(false);
	setHintsTransformer(null);
	setInvisibleEnabled(false);
});

describe('live/hints-extension', () => {
	it('выключено — декораций нет', () => {
		const plugin = instantiate(typographyHintsExtension, makeView(['он сказал "да"']));
		expect(plugin.decorations.size).toBe(0);
	});

	it('включено с трансформером — подсвечивает изменённый фрагмент', () => {
		setHintsEnabled(true);
		setHintsTransformer((line) => line.replace(/"/g, '«'));
		const plugin = instantiate(typographyHintsExtension, makeView(['он сказал "да"']));
		expect(plugin.decorations.size).toBeGreaterThan(0);
	});

	it('update пересобирает декорации', () => {
		setHintsEnabled(true);
		setHintsTransformer((line) => line.replace(/"/g, '«'));
		const view = makeView(['"a"']);
		const plugin = instantiate(typographyHintsExtension, view);
		plugin.update({ view });
		expect(plugin.decorations.size).toBeGreaterThan(0);
	});

	it('защищённые строки (код) пропускаются', () => {
		setHintsEnabled(true);
		setHintsTransformer((line) => line.replace(/"/g, '«'));
		const view = makeView(['```', '"код"', '```', '"текст"']);
		const plugin = instantiate(typographyHintsExtension, view);
		// Изменяемая только последняя строка.
		expect(plugin.decorations.size).toBe(1);
	});
});

describe('live/invisible-extension', () => {
	it('выключено — декораций нет', () => {
		const plugin = instantiate(invisibleCharsExtension, makeView(['a\u00A0b']));
		expect(plugin.decorations.size).toBe(0);
	});

	it('включено — подсвечивает NBSP и SHY', () => {
		setInvisibleEnabled(true);
		const plugin = instantiate(invisibleCharsExtension, makeView(['a\u00A0b\u00ADc']));
		expect(plugin.decorations.size).toBe(2);
	});

	it('update пересобирает декорации', () => {
		setInvisibleEnabled(true);
		const view = makeView(['x\u00A0y']);
		const plugin = instantiate(invisibleCharsExtension, view);
		plugin.update({ view });
		expect(plugin.decorations.size).toBe(1);
	});
});
