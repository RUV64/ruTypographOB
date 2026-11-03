// ─────────────────────────────────────────────────────────────────────────
// ruTypographOB — точка входа.
// ─────────────────────────────────────────────────────────────────────────
import { Editor, MarkdownView, Notice, Plugin, TAbstractFile, TFile, normalizePath } from 'obsidian';
import type { RushyfenSettings, YoDictionaryStatus } from './src/types';
import type Hypher from 'hypher';
import { DEFAULT_SETTINGS } from './src/defaults';
import { createHypher } from './src/hyphenator';
import { RushyfenSettingTab } from './src/settings-tab';
import { applyTypography, removeAllTypography, TypographerHost } from './src/typography';
import { loadYoDictionary } from './src/dictionaries';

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

		// Слежение за изменением yo.json — перезагрузка словаря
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
	}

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
