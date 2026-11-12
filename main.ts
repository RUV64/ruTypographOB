import {
	Editor, MarkdownView, Notice, Plugin, TAbstractFile, TFile, normalizePath
} from 'obsidian';
import type { RushyfenSettings, YoDictionaryStatus } from './src/types';
import type Hypher from 'hypher';
import { DEFAULT_SETTINGS } from './src/defaults';
import { createHypher } from './src/hyphenator';
import { RushyfenSettingTab } from './src/settings-tab';
import { applyTypography, removeAllTypography, TypographerHost } from './src/typography';
import { loadYoDictionary } from './src/dictionaries';
import { protect } from './src/protect';
import { toUnicode, fromUnicode } from './src/format';
import { applyPipeline } from './src/transforms';
import { computeProtectedLines } from './src/live-protect';

/** Пустой Set — константа, чтобы не создавать каждый раз. */
const EMPTY_SET: ReadonlySet<number> = new Set();

function getManifestDir(plugin: Plugin): string | null {
	const dir = (plugin.manifest as { dir?: string }).dir;
	return dir ? normalizePath(dir) : null;
}

function getConfigDir(app: import('obsidian').App): string {
	return (app.vault as { configDir?: string }).configDir || '.obsidian';
}

export default class RuTypographOBPlugin extends Plugin implements TypographerHost {
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: Record<string, string> = {};
	yoStatus: YoDictionaryStatus = { loaded: false, count: 0, path: '', error: null };

	private reloadTimer: ReturnType<typeof setTimeout> | null = null;
	private liveTimer: ReturnType<typeof setTimeout> | null = null;
	private liveApplying = false;
	/** Элемент статус-бара. */
	private statusBarEl: HTMLElement | null = null;

	async onload() {
		await this.loadSettings();
		this.hypher = createHypher();
		await this.reloadYoDictionary(false);

		this.addCommand({
			id: 'apply-hyphens',
			name: 'Расставить переносы',
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'T' }],
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				applyTypography(this, editor, 'hyphens-only');
			}
		});

		this.addCommand({
			id: 'apply-hyphens-and-typography',
			name: 'Расставить переносы и применить типографику',
			hotkeys: [{ modifiers: ['Mod', 'Shift', 'Alt'], key: 'T' }],
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				applyTypography(this, editor, 'full');
			}
		});

		this.addCommand({
			id: 'apply-typography',
			name: 'Применить типографику',
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				applyTypography(this, editor, 'typography-only');
			}
		});

		this.addCommand({
			id: 'remove-all-typography',
			name: 'Убрать все типографские символы',
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				removeAllTypography(this, editor);
			}
		});

		// ─── Команда toggle live ────────────────────────────────────────
		this.addCommand({
			id: 'toggle-live-mode',
			name: 'Вкл/выкл live-режим',
			hotkeys: [{ modifiers: ['Mod', 'Alt'], key: 'T' }],
			callback: () => {
				void this.toggleLiveMode();
			}
		});

		// ─── Статус-бар ─────────────────────────────────────────────────
		this.statusBarEl = this.addStatusBarItem();
		this.statusBarEl.addClass('rutypograph-status');
		this.statusBarEl.style.cursor = 'pointer';
		this.statusBarEl.setAttribute('aria-label', 'ruTypographOB: клик — переключить live-режим');
		this.statusBarEl.addEventListener('click', () => {
			void this.toggleLiveMode();
		});
		this.updateStatusBar();

		// ─── Live-режим ─────────────────────────────────────────────────
		this.registerEvent(
			this.app.workspace.on('editor-change', (editor: Editor) => {
				this.onEditorChange(editor);
			})
		);

		// Слежение за изменением yo.json
		const onDictChanged = (file: TAbstractFile): void => {
			if (!(file instanceof TFile)) return;
			if (!file.path.endsWith('yo.json')) return;
			if (this.reloadTimer) clearTimeout(this.reloadTimer);
			this.reloadTimer = setTimeout(() => {
				void this.reloadYoDictionary(false);
			}, 300);
		};
		this.registerEvent(this.app.vault.on('modify', onDictChanged));
		this.registerEvent(this.app.vault.on('create', onDictChanged));
		this.registerEvent(this.app.vault.on('delete', onDictChanged));

		this.addSettingTab(new RushyfenSettingTab(this.app, this));
	}

	onunload() {
		if (this.reloadTimer) clearTimeout(this.reloadTimer);
		if (this.liveTimer) clearTimeout(this.liveTimer);
	}

	// ─── Статус-бар и toggle ────────────────────────────────────────────
	/** Обновляет текст и цвет индикатора по текущему `enableLiveMode`. */
	updateStatusBar(): void {
		if (!this.statusBarEl) return;
		if (this.settings.enableLiveMode) {
			this.statusBarEl.setText('live ON');
			this.statusBarEl.style.color = 'var(--color-green)';
		} else {
			this.statusBarEl.setText('live OFF');
			this.statusBarEl.style.color = 'var(--text-faint)';
		}
	}

	/** Переключает live-режим, сохраняет настройки, обновляет UI. */
	async toggleLiveMode(): Promise<void> {
		this.settings.enableLiveMode = !this.settings.enableLiveMode;
		await this.saveSettings();
		this.updateStatusBar();
		new Notice(
			`ruTypographOB: live-режим ${this.settings.enableLiveMode ? 'включён' : 'выключен'}`
		);
	}

	// ─── Live: обработка editor-change ──────────────────────────────────
	/**
	 * Триггеры:
	 *   • символ перед курсором ∈ `liveTriggerChars`;
	 *   • Enter (курсор в начале строки → обрабатывается предыдущая);
	 *   • выделение > 0 символов → обрабатывается выделение.
	 *
	 * Защита:
	 *   • `liveApplying` — от рекурсии;
	 *   • `computeProtectedLines` — пропуск multi-line code/math/frontmatter;
	 *   • fast-path в `getProtectedLines` — если в файле нет маркеров,
	 *     проверка мгновенная.
	 */
	private onEditorChange(editor: Editor): void {
		if (!this.settings.enableLiveMode) return;
		if (this.liveApplying) return;

		if (this.liveTimer) {
			clearTimeout(this.liveTimer);
			this.liveTimer = null;
		}

		// Есть выделение — обрабатываем его, а не строку
		if (editor.getSelection().length > 0) {
			this.liveTimer = setTimeout(() => this.applyLiveSelection(editor), 300);
			return;
		}

		const cursor = editor.getCursor();
		const line = editor.getLine(cursor.line);
		if (!line) return;

		// Enter: курсор в начале строки → обработать предыдущую
		if (cursor.ch === 0 && cursor.line > 0) {
			const prevNum = cursor.line - 1;
			if (this.canProcessLine(editor, prevNum)) {
				this.liveTimer = setTimeout(() => this.applyLiveLine(editor, prevNum), 300);
			}
			return;
		}

		// Символ перед курсором — триггер?
		const prevChar = line[cursor.ch - 1];
		const triggers = this.settings.liveTriggerChars || '';
		if (!prevChar || !triggers.includes(prevChar)) return;

		if (!this.canProcessLine(editor, cursor.line)) return;

		this.liveTimer = setTimeout(() => this.applyLiveLine(editor, cursor.line), 300);
	}

	/**
	 * Быстрая проверка, можно ли обрабатывать строку:
	 *   • быстрые эвристики (маркеры fence, пустой frontmatter-разделитель);
	 *   • multi-line защита через `computeProtectedLines`.
	 */
	private canProcessLine(editor: Editor, lineNum: number): boolean {
		const line = editor.getLine(lineNum);
		if (!line) return false;
		// Быстрые эвристики
		if (line.startsWith('```') || line.startsWith('~~~')) return false;
		if (line.trim() === '---') return false;
		// Multi-line защита
		return !this.getProtectedLines(editor).has(lineNum);
	}

	/**
	 * Возвращает Set защищённых multi-line строк.
	 * Fast-path: если в файле нет ``` / ~~~ / $$ / --- в начале,
	 * возвращает пустой Set без прохода по строкам.
	 */
	private getProtectedLines(editor: Editor): ReadonlySet<number> {
		const text = editor.getValue();
		if (
			!text.includes('```') &&
			!text.includes('~~~') &&
			!text.includes('$$') &&
			!/^---/.test(text)
		) {
			return EMPTY_SET;
		}
		return computeProtectedLines(text.split('\n'));
	}

	/** Применяет типографику к одной строке, сохраняя позицию курсора. */
	private applyLiveLine(editor: Editor, lineNum: number): void {
		if (this.liveApplying) return;
		const line = editor.getLine(lineNum);
		if (!line) return;

		this.liveApplying = true;
		try {
			const processed = this.processLive( line);
			if (processed === line) return;

			const cursor = editor.getCursor();
			const cursorOnLine = cursor.line === lineNum;
			const cursorCh = cursor.ch;

			editor.replaceRange(
				processed,
				{ line: lineNum, ch: 0 },
				{ line: lineNum, ch: line.length }
			);

			if (cursorOnLine) {
				try {
					editor.setCursor({ line: lineNum, ch: Math.min(cursorCh, processed.length) });
				} catch {
					/* позиция могла выйти за границы */
				}
			}
		} catch (e) {
			console.error('[ruTypographOB] live line error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	/** Применяет типографику к выделению. */
	private applyLiveSelection(editor: Editor): void {
		if (this.liveApplying) return;
		const selection = editor.getSelection();
		if (!selection) return;

		this.liveApplying = true;
		try {
			const processed = this.processLive(selection);
			if (processed === selection) return;
			editor.replaceSelection(processed);
		} catch (e) {
			console.error('[ruTypographOB] live selection error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	/**
	 * Прогоняет фрагмент (строку или выделение) через пайплайн.
	 * Принудительно отключает мягкие переносы — по ТЗ live без переносов.
	 */
	private processLive(text: string): string {
		const { masked, restore } = protect(text, this.settings.customReplacements || '');
		let t = toUnicode(masked);

		const effective: RushyfenSettings = { ...this.settings, enableSoftHyphens: false };

		const { text: transformed } = applyPipeline(t, {
			settings: effective,
			hypher: this.hypher,
			yoDictionary: this.yoDictionary
		});

		t = fromUnicode(transformed, this.settings.useUnicodeEntities);
		return restore(t);
	}

	// ─── Словари и настройки (без изменений) ────────────────────────────
	private pluginDir(): string {
		const manifestDir = getManifestDir(this);
		if (manifestDir) return manifestDir;
		return normalizePath(`${getConfigDir(this.app)}/plugins/${this.manifest.id}`);
	}

	async reloadYoDictionary(showNotice: boolean): Promise<void> {
		const result = await loadYoDictionary(
			this.app,
			this.pluginDir(),
			this.settings.yoDictionaryPath || ''
		);
		this.yoDictionary = result.dict;
		this.yoStatus = result.status;

		if (showNotice) {
			if (result.status.error) {
				new Notice(`ruTypographOB: словарь ёфикатора не загружен — ${result.status.error}`, 6000);
			} else {
				new Notice(`ruTypographOB: словарь ёфикатора загружен (${result.status.count} слов)`, 4000);
			}
		}
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
