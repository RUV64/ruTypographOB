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

/** Символы, после которых срабатывает live-обработка. */
const LIVE_TRIGGERS = ' .,!?;:…—–"»)]}';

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
	// ─── Live-режим ──────────────────────────────────────────────────────
	/** Таймер debounce — чтобы не дёргать на каждое нажатие. */
	private liveTimer: ReturnType<typeof setTimeout> | null = null;
	/** Флаг рекурсии — наш replaceRange вызывает editor-change снова. */
	private liveApplying = false;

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

	// ─── Live-режим: обработчик editor-change ───────────────────────────
	/**
	 * Вызывается на каждое изменение редактора. Проверяет:
	 *   1) включён ли live-режим;
	 *   2) не наш ли это replaceRange (флаг liveApplying);
	 *   3) символ перед курсором — триггерный.
	 * Если всё ок — дебаунсит и вызывает applyLiveLine.
	 */
	private onEditorChange(editor: Editor): void {
		if (!this.settings.enableLiveMode) return;
		if (this.liveApplying) return;

		// Сбрасываем предыдущий debounce
		if (this.liveTimer) {
			clearTimeout(this.liveTimer);
			this.liveTimer = null;
		}

		const cursor = editor.getCursor();
		const line = editor.getLine(cursor.line);
		if (line === null || line === undefined) return;

		// Enter: курсор на (line, 0) — обработать предыдущую строку
		if (cursor.ch === 0 && cursor.line > 0) {
			const prevLine = editor.getLine(cursor.line - 1);
			if (
				prevLine &&
				prevLine.length > 0 &&
				!prevLine.startsWith('```') &&
				!prevLine.startsWith('~~~') &&
				!prevLine.startsWith('---') &&
				!prevLine.includes('$')
			) {
				this.liveTimer = setTimeout(() => this.applyLiveLine(editor, cursor.line - 1), 300);
			}
			return;
		}

		// Символ перед курсором — триггер?
		const prevChar = line[cursor.ch - 1];
		if (!prevChar || !LIVE_TRIGGERS.includes(prevChar)) return;

		// Не трогаем code/math/frontmatter по простым признакам
		if (
			line.startsWith('```') ||
			line.startsWith('~~~') ||
			line.startsWith('---') ||
			line.includes('$')
		) return;

		this.liveTimer = setTimeout(() => this.applyLiveLine(editor, cursor.line), 300);
	}

	/**
	 * Применяет типографику к одной строке. Сохраняет позицию курсора
	 * (с поправкой на изменение длины строки).
	 */
	private applyLiveLine(editor: Editor, lineNum: number): void {
		if (this.liveApplying) return;
		const line = editor.getLine(lineNum);
		if (!line) return;

		this.liveApplying = true;
		try {
			const processed = this.processLiveLine(line);
			if (processed === line) return;

			const cursor = editor.getCursor();
			const cursorLine = cursor.line;
			const cursorCh = cursor.ch;

			editor.replaceRange(
				processed,
				{ line: lineNum, ch: 0 },
				{ line: lineNum, ch: line.length }
			);

			// Восстанавливаем курсор, если он был на этой же строке
			if (cursorLine === lineNum) {
				const newCh = Math.min(cursorCh, processed.length);
				try {
					editor.setCursor({ line: lineNum, ch: newCh });
				} catch {
					/* позиция могла выйти за границы — не критично */
				}
			}
		} catch (e) {
			console.error('[ruTypographOB] live error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	/**
	 * Прогоняет одну строку через пайплайн.
	 * Принудительно отключает enableSoftHyphens — по требованию
	 * «live-режим (кроме переносов)».
	 */
	private processLiveLine(line: string): string {
		const { masked, restore } = protect(line, this.settings.customReplacements || '');
		let text = toUnicode(masked);

		// Копия настроек с отключёнными переносами
		const effectiveSettings: RushyfenSettings = {
			...this.settings,
			enableSoftHyphens: false
		};

		const { text: transformed } = applyPipeline(text, {
			settings: effectiveSettings,
			hypher: this.hypher, // не используется при enableSoftHyphens=false
			yoDictionary: this.yoDictionary
		});

		text = fromUnicode(transformed, this.settings.useUnicodeEntities);
		return restore(text);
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
