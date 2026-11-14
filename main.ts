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
import { WelcomeModal } from './src/welcome-modal';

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
	private statusBarEl: HTMLElement | null = null;

	async onload() {
		await this.loadSettings();
		this.hypher = createHypher();
		await this.reloadYoDictionary(false);

		this.addCommand({
			id: 'apply-hyphens', name: 'Расставить переносы',
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'T' }],
			editorCallback: (editor) => applyTypography(this, editor, 'hyphens-only')
		});
		this.addCommand({
			id: 'apply-hyphens-and-typography', name: 'Расставить переносы и применить типографику',
			hotkeys: [{ modifiers: ['Mod', 'Shift', 'Alt'], key: 'T' }],
			editorCallback: (editor) => applyTypography(this, editor, 'full')
		});
		this.addCommand({
			id: 'apply-typography', name: 'Применить типографику',
			editorCallback: (editor) => applyTypography(this, editor, 'typography-only')
		});
		this.addCommand({
			id: 'remove-all-typography', name: 'Убрать все типографские символы',
			editorCallback: (editor) => removeAllTypography(this, editor)
		});
		this.addCommand({
			id: 'toggle-live-mode', name: 'Вкл/выкл live-режим',
			hotkeys: [{ modifiers: ['Mod', 'Alt'], key: 'T' }],
			callback: () => { void this.toggleLiveMode(); }
		});

		// Статус-бар
		this.statusBarEl = this.addStatusBarItem();
		this.statusBarEl.addClass('rutypograph-status');
		this.statusBarEl.style.cursor = 'pointer';
		this.statusBarEl.setAttribute('aria-label', 'ruTypographOB: клик — переключить live');
		this.statusBarEl.addEventListener('click', () => { void this.toggleLiveMode(); });
		this.updateStatusBar();

		// Live
		this.registerEvent(this.app.workspace.on('editor-change', (editor: Editor) => {
			this.onEditorChange(editor);
		}));

		// Paste
		this.registerDomEvent(document, 'paste', (evt: ClipboardEvent) => {
			this.onPaste(evt);
		}, true);

		// Yo.json watcher
		const onDictChanged = (file: TAbstractFile): void => {
			if (!(file instanceof TFile)) return;
			if (!file.path.endsWith('yo.json')) return;
			if (this.reloadTimer) clearTimeout(this.reloadTimer);
			this.reloadTimer = setTimeout(() => { void this.reloadYoDictionary(false); }, 300);
		};
		this.registerEvent(this.app.vault.on('modify', onDictChanged));
		this.registerEvent(this.app.vault.on('create', onDictChanged));
		this.registerEvent(this.app.vault.on('delete', onDictChanged));

		this.addSettingTab(new RushyfenSettingTab(this.app, this));

		// Welcome
		if (!this.settings.welcomeShown) {
			// Небольшая задержка, чтобы Obsidian успел загрузить workspace
			setTimeout(() => {
				new WelcomeModal(this.app, (opts) => {
					this.settings.welcomeShown = true;
					void this.saveSettings();
					if (opts.openSettings) this.openPluginSettings();
				}).open();
			}, 500);
		}
	}

	onunload() {
		if (this.reloadTimer) clearTimeout(this.reloadTimer);
		if (this.liveTimer) clearTimeout(this.liveTimer);
	}

	// ─── Paste ──────────────────────────────────────────────────────────
	private onPaste(evt: ClipboardEvent): void {
		if (!this.settings.enablePasteTypograph) return;
		if (this.liveApplying) return;

		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view || !view.editor.hasFocus()) return;

		const data = evt.clipboardData;
		if (!data) return;
		const text = data.getData('text/plain');
		if (!text || text.length < 3) return;

		// Не трогаем вставку файлов/изображений
		if (data.types.some(t => t !== 'text/plain' && t !== 'text/html')) return;

		// Не трогаем вставку внутрь code-блока
		const editor = view.editor;
		const cursor = editor.getCursor();
		if (this.getProtectedLines(editor).has(cursor.line)) return;

		evt.preventDefault();
		evt.stopPropagation();

		try {
			const processed = this.processText(text);
			editor.replaceSelection(processed);
		} catch (e) {
			console.error('[ruTypographOB] paste error:', e);
			editor.replaceSelection(text);
		}
	}

	// ─── Статус-бар / toggle ────────────────────────────────────────────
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

	async toggleLiveMode(): Promise<void> {
		this.settings.enableLiveMode = !this.settings.enableLiveMode;
		await this.saveSettings();
		this.updateStatusBar();
		new Notice(`ruTypographOB: live ${this.settings.enableLiveMode ? 'включён' : 'выключен'}`);
	}

	openPluginSettings(): void {
		const setting = (this.app as { setting?: { open(): void; openTabById(id: string): void } }).setting;
		if (!setting) return;
		setting.open();
		setting.openTabById(this.manifest.id);
	}

	// ─── Live ───────────────────────────────────────────────────────────
	private onEditorChange(editor: Editor): void {
		if (!this.settings.enableLiveMode) return;
		if (this.liveApplying) return;
		if (this.liveTimer) { clearTimeout(this.liveTimer); this.liveTimer = null; }

		if (editor.getSelection().length > 0) {
			this.liveTimer = setTimeout(() => this.applyLiveSelection(editor), 300);
			return;
		}

		const cursor = editor.getCursor();
		const line = editor.getLine(cursor.line);
		if (!line) return;

		if (cursor.ch === 0 && cursor.line > 0) {
			const prevNum = cursor.line - 1;
			if (this.canProcessLine(editor, prevNum)) {
				this.liveTimer = setTimeout(() => this.applyLiveLine(editor, prevNum), 300);
			}
			return;
		}

		const prevChar = line[cursor.ch - 1];
		const triggers = this.settings.liveTriggerChars || '';
		if (!prevChar || !triggers.includes(prevChar)) return;
		if (!this.canProcessLine(editor, cursor.line)) return;
		this.liveTimer = setTimeout(() => this.applyLiveLine(editor, cursor.line), 300);
	}

	private canProcessLine(editor: Editor, lineNum: number): boolean {
		const line = editor.getLine(lineNum);
		if (!line) return false;
		if (line.startsWith('```') || line.startsWith('~~~')) return false;
		if (line.trim() === '---') return false;
		return !this.getProtectedLines(editor).has(lineNum);
	}

	private getProtectedLines(editor: Editor): ReadonlySet<number> {
		const text = editor.getValue();
		if (!text.includes('```') && !text.includes('~~~') && !text.includes('$$') && !/^---/.test(text)) {
			return EMPTY_SET;
		}
		return computeProtectedLines(text.split('\n'));
	}

	private applyLiveLine(editor: Editor, lineNum: number): void {
		if (this.liveApplying) return;
		const line = editor.getLine(lineNum);
		if (!line) return;
		this.liveApplying = true;
		try {
			const processed = this.processText(line, { skipHyphens: true });
			if (processed === line) return;
			const cursor = editor.getCursor();
			const onLine = cursor.line === lineNum;
			const ch = cursor.ch;
			editor.replaceRange(processed, { line: lineNum, ch: 0 }, { line: lineNum, ch: line.length });
			if (onLine) {
				try { editor.setCursor({ line: lineNum, ch: Math.min(ch, processed.length) }); } catch {}
			}
		} catch (e) {
			console.error('[ruTypographOB] live line error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	private applyLiveSelection(editor: Editor): void {
		if (this.liveApplying) return;
		const sel = editor.getSelection();
		if (!sel) return;
		this.liveApplying = true;
		try {
			const processed = this.processText(sel, { skipHyphens: true });
			if (processed === sel) return;
			editor.replaceSelection(processed);
		} catch (e) {
			console.error('[ruTypographOB] live selection error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	/**
	 * Применяет типографику к строке.
	 * @param opts.skipHyphens — не ставить мягкие переносы (для live).
	 */
	private processText(text: string, opts: { skipHyphens?: boolean } = {}): string {
		const { masked, restore } = protect(text, this.settings.customReplacements || '');
		let t = toUnicode(masked);
		const effective: RushyfenSettings = { ...this.settings };
		if (opts.skipHyphens) effective.enableSoftHyphens = false;
		const { text: transformed } = applyPipeline(t, {
			settings: effective,
			hypher: this.hypher,
			yoDictionary: this.yoDictionary
		});
		t = fromUnicode(transformed, this.settings.useUnicodeEntities);
		return restore(t);
	}

	// ─── Словари и настройки ────────────────────────────────────────────
	private pluginDir(): string {
		const manifestDir = getManifestDir(this);
		if (manifestDir) return manifestDir;
		return normalizePath(`${getConfigDir(this.app)}/plugins/${this.manifest.id}`);
	}

	async reloadYoDictionary(showNotice: boolean): Promise<void> {
		const result = await loadYoDictionary(this.app, this.pluginDir(), this.settings.yoDictionaryPath || '');
		this.yoDictionary = result.dict;
		this.yoStatus = result.status;
		if (showNotice) {
			new Notice(result.status.error
				? `ruTypographOB: словарь не загружен — ${result.status.error}`
				: `ruTypographOB: словарь загружен (${result.status.count} слов)`,
				6000);
		}
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}
	async saveSettings() {
		await this.saveData(this.settings);
	}
}
