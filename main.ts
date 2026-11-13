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

		this.addCommand({
			id: 'toggle-live-mode',
			name: 'Вкл/выкл live-режим',
			hotkeys: [{ modifiers: ['Mod', 'Alt'], key: 'T' }],
			callback: () => { void this.toggleLiveMode(); }
		});

		this.statusBarEl = this.addStatusBarItem();
		this.statusBarEl.addClass('rutypograph-status');
		this.statusBarEl.style.cursor = 'pointer';
		this.statusBarEl.setAttribute('aria-label', 'ruTypographOB: клик — переключить live-режим');
		this.statusBarEl.addEventListener('click', () => { void this.toggleLiveMode(); });
		this.updateStatusBar();

		this.registerEvent(
			this.app.workspace.on('editor-change', (editor: Editor) => {
				this.onEditorChange(editor);
			})
		);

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
	}

	onunload() {
		if (this.reloadTimer) clearTimeout(this.reloadTimer);
		if (this.liveTimer) clearTimeout(this.liveTimer);
	}

	// ─── Статус-бар и toggle ────────────────────────────────────────────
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
		new Notice(`ruTypographOB: live-режим ${this.settings.enableLiveMode ? 'включён' : 'выключен'}`);
	}

	// ─── Live: обработка editor-change ──────────────────────────────────
	private onEditorChange(editor: Editor): void {
		if (!this.settings.enableLiveMode) return;
		if (this.liveApplying) return;

		if (this.liveTimer) {
			clearTimeout(this.liveTimer);
			this.liveTimer = null;
		}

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

    /**
     * Применяет типографику к одной строке.
     *
     * Курсор отслеживается через сентинел \uE003, вставляемый в позицию
     * курсора перед прогоном. После трансформации находим сентинел в
     * результате и ставим курсор туда. Это решает проблему «съезда»
     * курсора, когда cleanupSpaces/convertQuotes меняют длину строки.
     *
     * Если сентинел «погиб» (пользовательская замена его съела) —
     * fallback на Math.min(cursorCh, processed.length).
     */
    private applyLiveLine(editor: Editor, lineNum: number): void {
	    if (this.liveApplying) return;
	    const line = editor.getLine(lineNum);
	    if (!line) return;

	    const cursor = editor.getCursor();
	    const cursorOnLine = cursor.line === lineNum;
	    const cursorCh = cursor.ch;

	    this.liveApplying = true;
	    try {
		    const SENTINEL = '\uE003';
		    const withMarker = cursorOnLine
			    ? line.slice(0, cursorCh) + SENTINEL + line.slice(cursorCh)
			    : line;

		    const processedMarker = this.processLive(withMarker);

		    const idx = processedMarker.indexOf(SENTINEL);
		    const processed = idx >= 0
			    ? processedMarker.slice(0, idx) + processedMarker.slice(idx + SENTINEL.length)
			    : processedMarker;

		    if (processed === line) return;

		    editor.replaceRange(
			    processed,
			    { line: lineNum, ch: 0 },
			    { line: lineNum, ch: line.length }
		    );

		    if (cursorOnLine) {
			    const newCh = idx >= 0 ? idx : Math.min(cursorCh, processed.length);
			    try {
				    editor.setCursor({ line: lineNum, ch: newCh });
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

	// ─── Словари ────────────────────────────────────────────────────────
	private pluginDir(): string {
		const manifestDir = getManifestDir(this);
		if (manifestDir) return manifestDir;
		return normalizePath(`${getConfigDir(this.app)}/plugins/${this.manifest.id}`);
	}

	/** Путь к пользовательским настройкам: <plugin>/data/settings.json. */
	private settingsFilePath(): string {
		return normalizePath(`${this.pluginDir()}/data/settings.json`);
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

	// ─── Настройки: load / save ─────────────────────────────────────────
	/**
	 * Загружает настройки.
	 *   1. Если <plugin>/data/settings.json есть — читаем его.
	 *   2. Иначе — миграция из Obsidian data.json (старый формат).
	 *   3. Иначе — DEFAULT_SETTINGS + запись файла.
	 */
	async loadSettings() {
		const settingsPath = this.settingsFilePath();
		const fileData = await this.tryReadJson(settingsPath);
		if (fileData) {
			this.settings = Object.assign({}, DEFAULT_SETTINGS, fileData);
			return;
		}

		// Миграция из data.json (стандартный Obsidian loadData)
		const legacy = await this.loadData();
		if (legacy && typeof legacy === 'object' && Object.keys(legacy as object).length > 0) {
			this.settings = Object.assign({}, DEFAULT_SETTINGS, legacy);
			await this.saveSettings();
			new Notice('ruTypographOB: настройки перенесены в data/settings.json', 5000);
			return;
		}

		// Первый запуск
		this.settings = Object.assign({}, DEFAULT_SETTINGS);
		await this.saveSettings();
	}

	/** Сохраняет настройки в data/settings.json. Создаёт папку при необходимости. */
	async saveSettings() {
		const settingsPath = this.settingsFilePath();
		try {
			const dataDir = normalizePath(`${this.pluginDir()}/data`);
			if (!(await this.app.vault.adapter.exists(dataDir))) {
				await this.app.vault.adapter.mkdir(dataDir);
			}
			await this.app.vault.adapter.write(
				settingsPath,
				JSON.stringify(this.settings, null, 2)
			);
		} catch (e) {
			console.error('[ruTypographOB] saveSettings:', e);
			new Notice(`ruTypographOB: не удалось сохранить настройки — ${(e as Error).message}`, 6000);
		}
	}

	/** Пытается прочитать JSON-объект из файла. Возвращает null при любой ошибке. */
	private async tryReadJson(path: string): Promise<Record<string, unknown> | null> {
		try {
			const raw = await this.app.vault.adapter.read(path);
			const parsed = JSON.parse(raw.replace(/^\uFEFF/, '').trim());
			if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
			return parsed as Record<string, unknown>;
		} catch {
			return null;
		}
	}
}
