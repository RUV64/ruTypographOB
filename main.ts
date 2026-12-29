/**
 * Точка входа плагина.
 * релиз 3.2.0
 * Отвечает за:
 *   • загрузку настроек, локалей, словаря ёфикатора;
 *   • регистрацию команд и обработчиков событий;
 *   • статус-бар с индикатором live-режима;
 *   • live-обработку editor-change;
 *   • paste-обработку;
 *   • welcome-модалку при первом запуске.
 *
 * Логика типографики — в src/typography.ts. Здесь только регистрация
 * и координация.
 */
import {
	App, Editor, FuzzySuggestModal, Notice, Platform, Plugin,
	TAbstractFile, TFile, normalizePath
} from 'obsidian';
import type { BatchProcessor } from './src/batch/run';
import type { BatchManifest, FolderBatchOptions } from './src/batch/types';
import type { RushyfenSettings, YoDictionary, YoDictionaryStatus } from './src/types';
import type { Hypher } from './src/vendor/hypher';
import { DEFAULT_SETTINGS } from './src/defaults';
import { createHypher } from './src/hyphenator';
import { RushyfenSettingTab } from './src/settings-tab';
import { applyTypography, removeAllTypography, TypographerHost } from './src/typography';
import { loadYoDictionary } from './src/dictionaries';
import { migrateLegacy } from './src/transforms/custom-legacy';
import { getBuiltinYoDictionary, BUILTIN_YO_COUNT, BUILTIN_YO_SHA256 } from './src/yo-builtin';
import { downloadYoDictionary as fetchYoDictionary } from './src/yo-download';
import { yoDictionaryUrl } from './src/constants';
import { processTypographText } from './src/core/processor';
import { createProcessingContext } from './src/core/context';
import { cleanPastedText } from './src/transforms/paste';
import { findActivePastePlugins } from './src/paste-conflicts';
import { ProtectedLinesCache } from './src/live-protect';
import { WelcomeModal } from './src/welcome-modal';
import { WhatsNewModal } from './src/whats-new-modal';
import { YoReportModal } from './src/yo-report-modal';
import { SettingsJsonModal } from './src/modals/settings-json';
import { YoWordsModal } from './src/modals/yo-words';
import { DiagnosticsModal } from './src/modals/diagnostics';
import { exportSettings } from './src/settings-transfer';
import { addYoWord, mergeYoWords } from './src/yo-words';
import { effectiveYoDictionary, collectYoChanges } from './src/transforms/yo';
import { invisibleCharsExtension, setInvisibleEnabled } from './src/live/invisible-extension';
import { typographyHintsExtension, setHintsEnabled, setHintsTransformer } from './src/live/hints-extension';
import { errorMessage } from './src/utils/errors';
import { resolveLocale, setLocale, t } from './src/i18n';
import { buildVlProvider, publishProvider, unpublishProvider } from './src/vl-tools';

/**
 * Возвращает папку, в которой лежит main.js плагина.
 * manifest.dir — недокументированное, но стабильное поле Obsidian,
 * содержащее путь к папке плагина относительно .obsidian/plugins/.
 *
 * Fallback на `.obsidian/plugins/<id>` — на случай, если manifest.dir
 * нет (старые версии Obsidian).
 */
function getManifestDir(plugin: Plugin): string | null {
	const dir = (plugin.manifest as { dir?: string }).dir;
	return dir ? normalizePath(dir) : null;
}

function getConfigDir(app: import('obsidian').App): string {
	// Vault#configDir — реальная папка конфигурации (её можно переименовать).
	return app.vault.configDir;
}

/**
 * Плагин. Реализует TypographerHost — это гарантирует через TS,
 * что у нас есть все поля, ожидаемые typography.ts (app, settings,
 * hypher, yoDictionary, yoStatus, saveSettings).
 */
export default class RuTypographOBPlugin extends Plugin implements TypographerHost {
	settings: RushyfenSettings;
	hypher: Hypher;
	/**
	 * Рабочий словарь ёфикатора. Заполняется при onload():
	 *   • файл <plugin>/data/yo.json, если он есть (перекрывает всё);
	 *   • иначе — встроенный компактный словарь (и только когда ёфикатор включён,
	 *     чтобы не тратить время на разбор 58k слов при выключенной опции).
	 */
	yoDictionary: YoDictionary = new Map();
	yoStatus: YoDictionaryStatus = { loaded: false, count: 0, path: '', error: null, source: 'none' };

	// ─── Таймеры и флаги ────────────────────────────────────────────────
	/** Debounce для watcher'а yo.json (300 мс). */
	private reloadTimer: number | null = null;
	/** Debounce для live-обработки (300 мс). */
	private liveTimer: number | null = null;
	/** Таймер отложенного показа welcome/«Что нового». */
	private introTimer: number | null = null;
	/** Токен поколения перезагрузки словаря (защита от гонки). */
	private yoReloadSeq = 0;
	/** Вкладка настроек (для обновления после импорта). */
	private settingTab: RushyfenSettingTab | null = null;
	/** Флаг рекурсии — наш replaceRange снова вызывает editor-change. */
	private liveApplying = false;
	/** Элемент статус-бара (live ON/OFF). */
	private statusBarEl: HTMLElement | null = null;

	async onload() {
		// ─── 1. Настройки и локали ──────────────────────────────────────
		await this.loadSettings();
		await this.migrateCustomReplacements();
		// Локали скомпилированы в main.js (см. src/i18n) — остаётся
		// только выбрать язык по настройке.
		setLocale(resolveLocale(this.settings.language));

		// ─── 2. Hypher и ёфикатор (ОДИН раз) ────────────────────────────
		// В прошлой версии было дублирование (два createHypher и два
		// reloadYoDictionary) — исправлено здесь.
		this.hypher = createHypher();
		await this.reloadYoDictionary(false);

		// ─── 3. Команды ─────────────────────────────────────────────────
		// Имена команд берутся из t() на момент onload. При смене языка
		// переименование команд не произойдёт (addCommand не поддерживает
		// переименование в Obsidian) — нужна перезагрузка плагина.
		this.addCommand({
			id: 'apply-hyphens',
			name: t('commands.applyHyphens'),
			editorCallback: (editor) => applyTypography(this, editor, 'hyphens-only')
		});
		this.addCommand({
			id: 'apply-hyphens-and-typography',
			name: t('commands.applyHyphensAndTypography'),
			editorCallback: (editor) => applyTypography(this, editor, 'full')
		});
		this.addCommand({
			id: 'apply-typography',
			name: t('commands.applyTypography'),
			editorCallback: (editor) => applyTypography(this, editor, 'typography-only')
		});
		this.addCommand({
			id: 'remove-all-typography',
			name: t('commands.removeAllTypography'),
			editorCallback: (editor) => removeAllTypography(this, editor)
		});
		this.addCommand({
			id: 'typograph-folder',
			name: t('commands.typographFolder'),
			callback: () => { void this.runFolderBatchCommand(); }
		});
		this.addCommand({
			id: 'rollback-last-batch',
			name: t('commands.rollbackBatch'),
			callback: () => { void this.rollbackBatchCommand(); }
		});
		this.addCommand({
			id: 'toggle-live-mode',
			name: t('commands.toggleLiveMode'),
			callback: () => { void this.toggleLiveMode(); }
		});
		this.addCommand({
			id: 'yoficator-report',
			name: t('commands.yoficatorReport'),
			editorCallback: (editor) => this.showYoReport(editor)
		});
		this.addCommand({
			id: 'add-yo-word',
			name: t('commands.addYoWord'),
			editorCallback: (editor) => this.addYoWordCommand(editor)
		});
		this.addCommand({
			id: 'toggle-invisible-chars',
			name: t('commands.toggleInvisible'),
			callback: () => this.toggleInvisibleCommand()
		});
		this.addCommand({
			id: 'toggle-hints',
			name: t('commands.toggleHints'),
			callback: () => this.toggleHintsCommand()
		});
		this.addCommand({
			id: 'typograph-check',
			name: t('commands.typographCheck'),
			editorCallback: (editor) => this.typographCheckCommand(editor)
		});

		// ─── 3b. Провайдер vl-tools (уровень 1) ────────────────────────
		// Публикуем кнопки панели в onload и повторно после готовности
		// layout — на случай, если vl-tools загрузился позже.
		this.publishVlProvider();
		this.app.workspace.onLayoutReady(() => this.publishVlProvider());

		// ─── 4. Статус-бар ──────────────────────────────────────────────
		this.statusBarEl = this.addStatusBarItem();
		this.statusBarEl.addClass('rutypograph-status');
		this.statusBarEl.setAttribute('aria-label', t('statusBar.liveTooltip'));
		// Клик по индикатору — toggle live.
		this.statusBarEl.addEventListener('click', () => { void this.toggleLiveMode(); });
		this.updateStatusBar();

		// ─── 5. Live-режим (editor-change) ──────────────────────────────
		this.registerEvent(this.app.workspace.on('editor-change', (editor: Editor) => {
			this.onEditorChange(editor);
		}));

		// ─── 5b. Подсветка невидимых символов (CM6, §5) ─────────────────
		this.registerEditorExtension(invisibleCharsExtension);
		setInvisibleEnabled(this.settings.enableLiveDecorations);

		// ─── 5c. Неразрушающие подсказки типографики (CM6, §5) ──────────
		this.registerEditorExtension(typographyHintsExtension);
		setHintsTransformer((line) => this.processText(line, { skipHyphens: true }));
		setHintsEnabled(this.settings.enableLiveHints);

		// ─── 6. Paste-обработка ─────────────────────────────────────────
		// Подписываемся на документированное событие Obsidian `editor-paste`,
		// а не на DOM `paste` с capture/stopPropagation: так мы не перехватываем
		// событие у других плагинов (Paste Table, NamedLinks, Auto Link Title),
		// которые используют то же событие.
		// registerEvent автоматически снимет подписку при onunload.
		this.registerEvent(
			this.app.workspace.on('editor-paste', (evt, editor) => this.onPaste(evt, editor))
		);

		// ─── 7. Watcher yo.json ─────────────────────────────────────────
		// Если пользователь редактирует yo.json — перезагружаем словарь
		// с debounce 300 мс (избегаем чтения на каждом keystroke).
		const onDictChanged = (file: TAbstractFile): void => {
			if (!(file instanceof TFile)) return;
			if (!file.path.endsWith('yo.json')) return;
			if (this.reloadTimer) window.clearTimeout(this.reloadTimer);
			this.reloadTimer = window.setTimeout(() => { void this.reloadYoDictionary(false); }, 300);
		};
		this.registerEvent(this.app.vault.on('modify', onDictChanged));
		this.registerEvent(this.app.vault.on('create', onDictChanged));
		this.registerEvent(this.app.vault.on('delete', onDictChanged));

		// ─── 8. Вкладка настроек ────────────────────────────────────────
		this.settingTab = new RushyfenSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		// ─── 9. Welcome / «Что нового» ──────────────────────────────────
		// Первый запуск — приветствие. После обновления — окно «Что нового»
		// (один раз на версию: сравниваем lastSeenVersion с manifest.version).
		// setTimeout 500 мс — чтобы Obsidian успел инициализировать workspace
		// (иначе getActiveViewOfType в кнопке «Открыть настройки» вернёт null).
		if (!this.settings.welcomeShown) {
			this.introTimer = window.setTimeout(() => {
				new WelcomeModal(this.app, (opts) => {
					this.settings.welcomeShown = true;
					this.settings.lastSeenVersion = this.manifest.version;
					void this.saveSettings();
					if (opts.openSettings) this.openPluginSettings();
				}).open();
			}, 500);
		} else if (this.settings.lastSeenVersion !== this.manifest.version) {
			this.introTimer = window.setTimeout(() => this.openWhatsNew(), 500);
		}
	}

	onunload() {
		// Снимаем таймеры, чтобы не сработали после выгрузки.
		// Event listeners (editor-change, editor-paste, vault.on) снимаются
		// автоматически через registerEvent.
		if (this.reloadTimer) window.clearTimeout(this.reloadTimer);
		if (this.liveTimer) window.clearTimeout(this.liveTimer);
		if (this.introTimer) window.clearTimeout(this.introTimer);
		// Снимаем провайдер кнопок панели vl-tools.
		unpublishProvider(this.app);
	}

	// ─── Paste ──────────────────────────────────────────────────────────
	/**
	 * Обработчик события `editor-paste` (Ctrl+V в редакторе).
	 *
	 * Порядок проверок:
	 *   1. Включена ли paste-обработка.
	 *   2. Не наш ли это replaceSelection (защита от рекурсии).
	 *   3. Не обработал ли вставку другой плагин (`evt.defaultPrevented`) —
	 *      тогда уступаем ему.
	 *   4. Не включён ли плагин, меняющий вставку (Paste Table, NamedLinks
	 *      и т. п.) — см. `pasteRespectOtherPlugins`.
	 *   5. Есть ли data и текст ≥3 символов.
	 *   6. Не вставка файла/изображения (только text/plain или text/html).
	 *   7. Не внутри code/math/frontmatter (getProtectedLines).
	 *
	 * Если все проверки пройдены:
	 *   • preventDefault — иначе Obsidian вставит исходный текст ПОСЛЕ
	 *     нашего replaceSelection;
	 *   • replaceSelection(processed) — вставляем обработанный.
	 *
	 * try/catch — если пайплайн упадёт, вставляем как есть (пользователь
	 * не потеряет данные).
	 */
	private onPaste(evt: ClipboardEvent, editor: Editor): void {
		if (!this.settings.enablePasteTypograph) return;
		if (this.liveApplying) return;

		// Кооперация через `editor-paste`: если вставку уже обработал другой
		// плагин (он вызвал preventDefault), не перехватываем её.
		if (evt.defaultPrevented) return;

		// Уступаем плагинам, которые сами преобразуют вставку.
		if (this.settings.pasteRespectOtherPlugins && findActivePastePlugins(this.app).length > 0) {
			return;
		}

		const data = evt.clipboardData;
		if (!data) return;
		const text = data.getData('text/plain');
		if (!text || text.length < 3) return;

		// Не трогаем вставку файлов/изображений.
		// Переменная type, а не t — чтобы не затенять импортированный t из i18n.
		if (data.types.some(type => type !== 'text/plain' && type !== 'text/html')) return;

		const cursor = editor.getCursor();
		if (this.getProtectedLines(editor).has(cursor.line)) return;

		evt.preventDefault();

		try {
			const source = this.settings.enablePasteCleanup
				? cleanPastedText(text, { before: editor.getLine(cursor.line).slice(0, cursor.ch) }) || text
				: text;
			const processed = this.processText(source);
			editor.replaceSelection(processed);
		} catch (e) {
			console.error('[ruTypographOB] paste error:', e);
			editor.replaceSelection(text);
		}
	}

	// ─── Статус-бар / toggle ────────────────────────────────────────────
	/** Обновляет текст и цвет индикатора live-режима. */
	updateStatusBar(): void {
		if (!this.statusBarEl) return;
		if (this.settings.enableLiveMode) {
			this.statusBarEl.setText(t('statusBar.liveOn'));
			this.statusBarEl.addClass('is-on');
			this.statusBarEl.removeClass('is-off');
		} else {
			this.statusBarEl.setText(t('statusBar.liveOff'));
			this.statusBarEl.addClass('is-off');
			this.statusBarEl.removeClass('is-on');
		}
	}

	/** Переключает live-режим. Вызывается из команды, статус-бара, настроек. */
	async toggleLiveMode(): Promise<void> {
		this.settings.enableLiveMode = !this.settings.enableLiveMode;
		await this.saveSettings();
		this.updateStatusBar();
		new Notice(this.settings.enableLiveMode ? t('notices.liveOn') : t('notices.liveOff'));
	}

	/**
	 * Открывает вкладку настроек плагина.
	 * app.setting — недокументированный, но стабильный API Obsidian.
	 * Если он недоступен/сломан — подсказываем пользователю открыть вручную.
	 */
	openPluginSettings(): void {
		try {
			const setting = (this.app as { setting?: { open(): void; openTabById(id: string): void } }).setting;
			if (setting) {
				setting.open();
				setting.openTabById(this.manifest.id);
				return;
			}
		} catch (e) {
			console.warn('[ruTypographOB] не удалось открыть настройки через app.setting:', errorMessage(e));
		}
		new Notice(t('notices.openSettingsFailed'), 8000);
	}

	/**
	 * Открывает окно «Что нового» для текущей версии. По закрытии (любым
	 * способом) фиксируем версию, чтобы окно больше не показывалось само.
	 */
	openWhatsNew(): void {
		const version = this.manifest.version;
		new WhatsNewModal(this.app, version, () => {
			if (this.settings.lastSeenVersion !== version) {
				this.settings.lastSeenVersion = version;
				void this.saveSettings();
			}
		}).open();
	}

	// ─── Интеграция с vl-tools (уровень 1) ──────────────────────────────
	/**
	 * Публикует провайдер кнопок панели `vl-tools`. Идемпотентно:
	 * вызывается из onload и после готовности layout (если vl-tools
	 * загрузился позже нас).
	 */
	private publishVlProvider(): void {
		publishProvider(this.app, buildVlProvider({
			applyTypography: (editor, mode) => { if (editor) applyTypography(this, editor, mode); },
			removeAllTypography: (editor) => { if (editor) removeAllTypography(this, editor); },
			checkTypography: (editor) => { if (editor) this.typographCheckCommand(editor); },
			reportYo: (editor) => { if (editor) this.showYoReport(editor); },
			addYoWord: (editor) => { if (editor) this.addYoWordCommand(editor); },
			toggleLiveMode: () => { void this.toggleLiveMode(); },
			toggleHints: () => this.toggleHintsCommand(),
			toggleInvisible: () => this.toggleInvisibleCommand(),
			batchFolder: () => { void this.runFolderBatchCommand(); },
			rollbackBatch: () => { void this.rollbackBatchCommand(); }
		}));
	}

	/**
	 * Отчёт «что изменит ёфикатор» для выделения или всей заметки (§4).
	 * Текст не изменяется — только диагностика.
	 */
	showYoReport(editor: Editor): void {
		const text = editor.getSelection() || editor.getValue();
		const dict = effectiveYoDictionary(createProcessingContext(this));
		new YoReportModal(this.app, collectYoChanges(text, dict)).open();
	}

	/**
	 * Добавляет слово (из выделения или под курсором) в «Свои ё-слова» (§4).
	 * Слово должно содержать «ё» — из него строится пара `е-форма -> ё-форма`.
	 */
	addYoWordCommand(editor: Editor): void {
		const cursor = editor.getCursor();
		let word = editor.getSelection().trim();
		if (!word) {
			const range = editor.wordAt(cursor);
			if (range) word = editor.getRange(range.from, range.to);
		}

		const result = addYoWord(this.settings.yoWordsText || '', word);
		if (!result.added) {
			const key = result.reason === 'exists'
				? 'notices.yoWordExists'
				: result.reason === 'no-yo' ? 'notices.yoWordNoYo' : 'notices.yoWordEmpty';
			new Notice(t(key));
			return;
		}

		this.settings.yoWordsText = result.text;
		void this.saveSettings().then(() => {
			new Notice(t('notices.yoWordAdded', { word: word.trim() }));
			this.settingTab?.refresh();
		});
	}

	// Сервисные действия (импорт/экспорт настроек и ё-слов, менеджер ё-слов)
	// намеренно НЕ регистрируются ни как команды Obsidian, ни в провайдере
	// `vl-tools`: палитра команд и панель инструментов — про работу с текстом.
	// Код оставлен как задел на будущие точки входа (например, кнопки в настройках).

	/** Копирует «свои ё-слова» в буфер обмена (§4). */
	async exportYoWordsCommand(): Promise<void> {
		try {
			await navigator.clipboard.writeText(this.settings.yoWordsText || '');
			new Notice(t('notices.yoWordsExported'), 4000);
		} catch {
			new Notice(t('notices.yoWordsExportFailed'), 5000);
		}
	}

	/** Дополняет «свои ё-слова» из буфера обмена (без дубликатов, §4). */
	async importYoWordsCommand(): Promise<void> {
		let text: string;
		try {
			text = await navigator.clipboard.readText();
		} catch {
			new Notice(t('notices.yoWordsImportFailed'), 5000);
			return;
		}

		const merged = mergeYoWords(this.settings.yoWordsText || '', text);
		if (merged.added === 0) {
			new Notice(t('notices.yoWordsNoneAdded'), 4000);
			return;
		}

		this.settings.yoWordsText = merged.text;
		await this.saveSettings();
		new Notice(t('notices.yoWordsImported', { count: merged.added }), 5000);
		this.settingTab?.refresh();
	}

	/** Открывает менеджер «своих ё-слов» (§4). */
	openYoWordsManager(): void {
		new YoWordsModal(
			this.app,
			() => this.settings.yoWordsText || '',
			(text) => {
				this.settings.yoWordsText = text;
				void this.saveSettings();
			}
		).open();
	}

	/** Экспорт настроек в JSON (модалка с копированием). */
	exportSettingsCommand(): void {
		new SettingsJsonModal(this.app, 'export', exportSettings(this.settings), null).open();
	}

	/** Импорт настроек из JSON (модалка). Применяет только известные ключи. */
	importSettingsCommand(): void {
		new SettingsJsonModal(this.app, 'import', exportSettings(this.settings), (values) => {
			Object.assign(this.settings, values);
			void this.saveSettings().then(() => {
				this.settingTab?.refresh();
				this.updateStatusBar();
			});
		}).open();
	}

	/**
	 * Применяет настройку подсветки невидимых символов (§5): переключает флаг
	 * и пересобирает декорации в открытых редакторах.
	 */
	applyLiveDecorations(): void {
		setInvisibleEnabled(this.settings.enableLiveDecorations);
		this.redrawEditors();
	}

	/** Форсирует пересборку CM6-декораций в открытых редакторах (§5). */
	private redrawEditors(): void {
		this.app.workspace.iterateAllLeaves((leaf) => {
			const cm = (leaf.view as { editor?: { cm?: { dispatch?: (spec: unknown) => void } } })?.editor?.cm;
			cm?.dispatch?.({});
		});
	}

	/**
	 * Применяет настройку неразрушающих подсказок (§5): переключает флаг
	 * и пересобирает декорации.
	 */
	applyLiveHints(): void {
		setHintsEnabled(this.settings.enableLiveHints);
		this.redrawEditors();
	}

	/** Команда-переключатель неразрушающих подсказок (§5). */
	toggleHintsCommand(): void {
		this.settings.enableLiveHints = !this.settings.enableLiveHints;
		void this.saveSettings();
		this.applyLiveHints();
		new Notice(this.settings.enableLiveHints ? t('notices.hintsOn') : t('notices.hintsOff'));
	}

	/** Команда-переключатель подсветки невидимых символов (§5). */
	toggleInvisibleCommand(): void {
		this.settings.enableLiveDecorations = !this.settings.enableLiveDecorations;
		void this.saveSettings();
		this.applyLiveDecorations();
		new Notice(this.settings.enableLiveDecorations ? t('notices.invisibleOn') : t('notices.invisibleOff'));
	}

	/**
	 * Диагностика: показывает, сколько замен сделало бы каждое правило (§7),
	 * не изменяя текст (выделение или вся заметка).
	 */
	typographCheckCommand(editor: Editor): void {
		const text = editor.getSelection() || editor.getValue();
		const { stats } = processTypographText(
			text,
			createProcessingContext(this, (detail) => new Notice(t('errors.regexError', { regex: detail }))),
			{ mode: 'full' }
		);
		new DiagnosticsModal(this.app, stats).open();
	}

	// ─── Live-режим ─────────────────────────────────────────────────────
	/**
	 * Обработчик editor-change.
	 *
	 * Логика:
	 *   1. Не включён live → return.
	 *   2. Рекурсия → return.
	 *   3. Сброс предыдущего debounce.
	 *   4. Если выделение — обработать выделение.
	 *   5. Enter в начале строки — обработать предыдущую.
	 *   6. Триггерный символ перед курсором — обработать строку.
	 *
	 * Debounce 300 мс: на быстром наборе обработка происходит только
	 * после паузы. Меньше — дёргает на каждом нажатии, больше — заметная
	 * задержка.

     * Обёрнут в try/catch: между срабатыванием события и обработкой
	 * пользователь может закрыть вкладку/редактор, и тогда
	 * getCursor() / getSelection() / getLine() бросят TypeError.
	 * В этом случае просто логируем и выходим — ничего страшного,
	 * следующее событие снова вызовет метод.
	 */
	private onEditorChange(editor: Editor): void {
		if (!this.settings.enableLiveMode) return;
		if (this.liveApplying) return;

		try {
			if (this.liveTimer) {
				window.clearTimeout(this.liveTimer);
				this.liveTimer = null;
			}

			// Выделение — обрабатываем его, не строку.
			if (editor.getSelection().length > 0) {
				this.liveTimer = window.setTimeout(() => this.applyLiveSelection(editor), 300);
				return;
			}

			const cursor = editor.getCursor();
			const line = editor.getLine(cursor.line);
			if (!line) return;

			// Enter в начале строки → обрабатываем предыдущую.
			if (cursor.ch === 0 && cursor.line > 0) {
				const prevNum = cursor.line - 1;
				if (this.canProcessLine(editor, prevNum)) {
					this.liveTimer = window.setTimeout(() => this.applyLiveLine(editor, prevNum), 300);
				}
				return;
			}

			// Символ перед курсором ∈ триггеры?
			const prevChar = line[cursor.ch - 1];
			const triggers = this.settings.liveTriggerChars || '';
			if (!prevChar || !triggers.includes(prevChar)) return;
			if (!this.canProcessLine(editor, cursor.line)) return;

			this.liveTimer = window.setTimeout(() => this.applyLiveLine(editor, cursor.line), 300);
		} catch (e) {
			console.error('[ruTypographOB] editor-change error:', e);
		}
	}

	/**
	 * Быстрая проверка в hot-path live-режима: только дешёвые эвристики
	 * (маркеры fence, frontmatter-разделитель). Полный разбор защищённых
	 * строк выполняется в applyLiveLine — после debounce, а не на каждое
	 * событие ввода/движения курсора.
	 * Возвращает false при любой ошибке доступа к редактору.
	 */
	private canProcessLine(editor: Editor, lineNum: number): boolean {
		try {
			const line = editor.getLine(lineNum);
			if (!line) return false;
			if (line.startsWith('```') || line.startsWith('~~~')) return false;
			if (line.trim() === '---') return false;
			return true;
		} catch {
			return false;
		}
	}

	private readonly protectedCache = new ProtectedLinesCache();

	/**
	 * Set защищённых multi-line строк, с кэшем по тексту документа.
	 *
	 * Разбор (fast-path без маркеров + проход по строкам) выполняется
	 * только при изменении текста; курсорные события и повторные вызовы
	 * на неизменном документе берут готовый результат из кэша.
	 */
	private getProtectedLines(editor: Editor): ReadonlySet<number> {
		return this.protectedCache.get(editor.getValue());
	}

	/**
	 * Применяет типографику к одной строке. Без мягких переносов.
	 * Сохраняет позицию курсора, если он был на этой же строке.
	 *
	 * liveApplying=true до и после — защита от рекурсии:
	 * editor.replaceRange вызовет editor-change снова, а внутри
	 * onEditorChange стоит `if (this.liveApplying) return`.

	 * Весь код в try/catch — редактор мог быть закрыт между
	 * срабатыванием debounce и вызовом метода.
	 * Флаг liveApplying снимается в finally — даже при падении.
	 */
	private applyLiveLine(editor: Editor, lineNum: number): void {
		if (this.liveApplying) return;
		this.liveApplying = true;
		try {
			const line = editor.getLine(lineNum);
			if (!line) return;

			// Multi-line защита (fence/math/frontmatter) — здесь, после
			// debounce, а не на каждое событие ввода.
			if (this.getProtectedLines(editor).has(lineNum)) return;

			const processed = this.processText(line, { skipHyphens: true, skipStructural: true });
			if (processed === line) return;

			const cursor = editor.getCursor();
			const onLine = cursor.line === lineNum;
			const ch = cursor.ch;

			editor.replaceRange(
				processed,
				{ line: lineNum, ch: 0 },
				{ line: lineNum, ch: line.length }
			);

			if (onLine) {
				try {
					editor.setCursor({ line: lineNum, ch: Math.min(ch, processed.length) });
				} catch { /* позиция вышла за границы — не критично */ }
			}
		} catch (e) {
			console.error('[ruTypographOB] live line error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	/**
	 * Применяет типографику к выделению (live-режим).
	 * Аналогично applyLiveLine — весь код в try/catch.
	 */
	private applyLiveSelection(editor: Editor): void {
		if (this.liveApplying) return;
		this.liveApplying = true;
		try {
			const sel = editor.getSelection();
			if (!sel) return;
			const processed = this.processText(sel, { skipHyphens: true, skipStructural: true });
			if (processed === sel) return;
			editor.replaceSelection(processed);
		} catch (e) {
			console.error('[ruTypographOB] live selection error:', e);
		} finally {
			this.liveApplying = false;
		}
	}

	/**
	 * Прогоняет текст через пайплайн (protect → pipeline → restore).
	 * Используется в live и paste.
	 *
	 * @param opts.skipHyphens — не ставить мягкие переносы.
	 *   Для live всегда true (по ТЗ live без переносов).
	 *   Для paste — берётся из настроек (по умолчанию ставит).
	 * @param opts.skipStructural — не запускать структурные (документные)
	 *   правила. Для live всегда true: обработка идёт по одной строке.
	 */
	private processText(
		text: string,
		opts: { skipHyphens?: boolean; skipStructural?: boolean } = {}
	): string {
		const { text: processed } = processTypographText(
			text,
			createProcessingContext(this),
			{ skipHyphens: opts.skipHyphens, skipStructural: opts.skipStructural }
		);
		return processed;
	}

	// ─── Словари и настройки ────────────────────────────────────────────
	/** Папка плагина (для загрузки yo.json и locales). */
	private pluginDir(): string {
		const manifestDir = getManifestDir(this);
		if (manifestDir) return manifestDir;
		return normalizePath(`${getConfigDir(this.app)}/plugins/${this.manifest.id}`);
	}

	/**
	 * Перезагружает словарь ёфикатора.
	 *
	 * Приоритет источников:
	 *   1. файл <plugin>/data/yo.json (или пользовательский путь) — он есть,
	 *      если пользователь скачал словарь кнопкой или положил вручную;
	 *   2. встроенный компактный словарь из main.js.
	 *
	 * @param showNotice — показывать ли Notice (при авто-перезагрузке
	 *                     через watcher — false, чтобы не спамить).
	 */
	async reloadYoDictionary(showNotice: boolean): Promise<void> {
		// Токен поколения: если за время await случилась ещё одна перезагрузка
		// (watcher + ручная кнопка), применяем только последний результат.
		const seq = ++this.yoReloadSeq;
		const result = await loadYoDictionary(this.app, this.pluginDir(), this.settings.yoDictionaryPath || '');

		let dict: YoDictionary;
		let status: YoDictionaryStatus;
		if (result.status.loaded) {
			dict = result.dict;
			status = { ...result.status, source: 'file' };
		} else {
			// Файла нет — используем встроенный словарь. Разбираем его
			// лениво (только когда ёфикатор реально включён).
			dict = this.settings.enableYo ? await getBuiltinYoDictionary() : new Map<string, string>();
			status = {
				loaded: true,
				count: BUILTIN_YO_COUNT,
				path: result.status.path,
				error: null,
				source: 'builtin'
			};
		}

		if (seq !== this.yoReloadSeq) return; // результат устарел
		this.yoDictionary = dict;
		this.yoStatus = status;

		if (showNotice) {
			const notice = status.source === 'file'
				? t('notices.yoLoaded', { count: status.count })
				: t('notices.yoLoadedBuiltin', { count: status.count });
			new Notice(notice, 6000);
		}
	}

	/**
	 * Скачивает словарь по URL из настроек (или по адресу релиза текущей
	 * версии) и перезагружает его. Используется кнопкой в настройках.
	 */
	async downloadYoDictionary(): Promise<void> {
		const custom = this.settings.yoDictionaryUrl.trim();
		const url = custom || yoDictionaryUrl(this.manifest.version);
		// Контрольную сумму проверяем только для нашего дефолтного адреса:
		// у пользовательского URL хэш может быть другим.
		const result = await fetchYoDictionary(
			this.app,
			this.pluginDir(),
			url,
			custom ? undefined : BUILTIN_YO_SHA256
		);

		if (!result.ok) {
			new Notice(t('notices.yoDownloadFailed', { error: result.error ?? '' }), 8000);
			return;
		}

		this.settings.yoDictionaryDownloadedAt = new Date().toISOString();
		await this.saveSettings();
		await this.reloadYoDictionary(false);
		new Notice(t('notices.yoDownloaded', { count: result.count }), 6000);
	}

	/**
	 * Удаляет скачанный словарь и возвращается к встроенному.
	 */
	async removeYoDictionary(): Promise<void> {
		const path = normalizePath(
			`${this.pluginDir()}/${(this.settings.yoDictionaryPath || 'data').trim()}/yo.json`
		);
		try {
			await this.app.vault.adapter.remove(path);
		} catch { /* файла нет — уже используем встроенный */ }
		this.settings.yoDictionaryDownloadedAt = '';
		await this.saveSettings();
		await this.reloadYoDictionary(false);
	}

	// ─── Пакетная обработка папки (Фаза 7) ──────────────────────────────

	private batchOptions(): FolderBatchOptions {
		return {
			mode: this.settings.folderBatchMode,
			recursive: this.settings.folderBatchRecursive,
			onlyChanged: this.settings.folderBatchOnlyChanged,
			backups: this.settings.folderBatchBackups,
			skipFrontmatterOff: this.settings.folderBatchSkipFrontmatterOff,
			exclude: this.settings.folderBatchExclude
		};
	}

	private batchProcessor(): BatchProcessor {
		return {
			process: (text, mode) => {
				const res = processTypographText(text, createProcessingContext(this, (detail) => new Notice(t('errors.regexError', { regex: detail }))), { mode });
				return { text: res.text, count: res.stats.reduce((sum, entry) => sum + entry.count, 0) };
			}
		};
	}

	/** Текущая папка = папка активного файла; корень vault не поддерживается. */
	private currentFolder(): string | null {
		const active = this.app.workspace.getActiveFile();
		if (!active) return null;
		const folder = active.parent?.path ?? '';
		return folder || null;
	}

	private async runFolderBatchCommand(): Promise<void> {
		if (!Platform.isDesktopApp) {
			new Notice(t('batch.notice.desktopOnly'), 6000);
			return;
		}
		const folder = this.currentFolder();
		if (!folder) {
			new Notice(t('batch.notice.noFolder'), 6000);
			return;
		}
		const { FolderBatchOptionsModal } = await import('./src/batch/options-modal');
		new FolderBatchOptionsModal(this.app, folder, this.batchOptions(), (options) => {
			void this.executeFolderBatch(folder, options);
		}).open();
	}

	private async executeFolderBatch(folder: string, options: FolderBatchOptions): Promise<void> {
		// Ленивая загрузка: модули читают fs/tmp и доступны только на десктопе.
		const [{ runFolderBatch }, { FolderBatchReportModal }] = await Promise.all([
			import('./src/batch/run'),
			import('./src/batch/report-modal')
		]);
		const processor = this.batchProcessor();
		// Предпросмотр обязателен: сначала dry-run, затем применение.
		const dry = await runFolderBatch(this.app, folder, options, processor, { dryRun: true });
		if (dry.report.changed === 0) {
			new Notice(t('batch.notice.noChanges'), 5000);
			return;
		}
		new FolderBatchReportModal(this.app, dry.report, 'preview', () => {
			void this.applyFolderBatch(folder, options, processor);
		}, null).open();
	}

	private async applyFolderBatch(folder: string, options: FolderBatchOptions, processor: BatchProcessor): Promise<void> {
		const [{ runFolderBatch }, { FolderBatchProgressModal }, { FolderBatchReportModal }] = await Promise.all([
			import('./src/batch/run'),
			import('./src/batch/progress-modal'),
			import('./src/batch/report-modal')
		]);
		const progress = new FolderBatchProgressModal(this.app);
		progress.open();

		const result = await runFolderBatch(this.app, folder, options, processor, {
			onProgress: (done, total, path) => progress.update(done, total, path),
			isCancelled: () => progress.isCancelled,
			maxRuns: this.settings.folderBatchMaxRuns,
			maxBytes: this.settings.folderBatchMaxBytes
		});
		progress.close();

		this.settings.folderBatchMode = options.mode;
		this.settings.folderBatchRecursive = options.recursive;
		this.settings.folderBatchOnlyChanged = options.onlyChanged;
		this.settings.folderBatchBackups = options.backups;
		this.settings.folderBatchSkipFrontmatterOff = options.skipFrontmatterOff;
		this.settings.folderBatchExclude = options.exclude;
		await this.saveSettings();

		new Notice(t('batch.notice.done', { changed: result.report.changed }), 6000);
		new FolderBatchReportModal(this.app, result.report, 'applied', null, () => {
			if (result.manifest) void this.rollbackBatch(result.manifest.id);
		}).open();
	}

	private async rollbackBatchCommand(): Promise<void> {
		if (!Platform.isDesktopApp) {
			new Notice(t('batch.notice.desktopOnly'), 6000);
			return;
		}
		const { listManifests } = await import('./src/batch/manifest');
		const manifests = listManifests();
		if (manifests.length === 0) {
			new Notice(t('batch.rollback.empty'), 6000);
			return;
		}

		class ManifestSuggest extends FuzzySuggestModal<BatchManifest> {
			constructor(app: App, private items: BatchManifest[], private onPick: (manifest: BatchManifest) => void) {
				super(app);
			}
			getItems(): BatchManifest[] { return this.items; }
			getItemText(manifest: BatchManifest): string {
				return `${new Date(manifest.createdAt).toLocaleString()} — ${manifest.folder} (${manifest.files.length})`;
			}
			onChooseItem(manifest: BatchManifest): void { this.onPick(manifest); }
		}

		new ManifestSuggest(this.app, manifests, (manifest) => { void this.rollbackBatch(manifest.id); }).open();
	}

	private async rollbackBatch(id: string): Promise<void> {
		const [{ readManifest }, { rollbackManifest }] = await Promise.all([
			import('./src/batch/manifest'),
			import('./src/batch/rollback')
		]);
		const manifest = readManifest(id);
		if (!manifest) {
			new Notice(t('batch.rollback.empty'), 6000);
			return;
		}
		const io = {
			read: async (path: string): Promise<string> => {
				const file = this.app.vault.getAbstractFileByPath(path);
				if (!(file instanceof TFile)) throw new Error('not found');
				return this.app.vault.read(file);
			},
			write: async (path: string, content: string): Promise<void> => {
				const file = this.app.vault.getAbstractFileByPath(path);
				if (!(file instanceof TFile)) throw new Error('not found');
				await this.app.vault.modify(file, content);
			}
		};
		const result = await rollbackManifest(manifest, io);
		new Notice(t('batch.rollback.done', {
			restored: result.restored.length,
			skipped: result.skipped.length
		}), 8000);
	}

	async loadSettings() {
		// Object.assign — shallow merge. Новые поля из DEFAULT_SETTINGS
		// автоматически подхватятся; старые — сохранят пользовательские
		// значения из data.json.
		const stored = (await this.loadData()) as Partial<RushyfenSettings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, stored ?? {});
	}

	/**
	 * Однократная миграция устаревшего формата пользовательских замен
	 * в три новые секции (Фаза 2c). Старая строка сохраняется для отката.
	 */
	private async migrateCustomReplacements(): Promise<void> {
		const s = this.settings;
		const hasNew = Boolean(
			(s.customRulesText || '').trim() ||
			(s.protectedPhrasesText || '').trim() ||
			(s.yoWordsText || '').trim()
		);
		const legacy = (s.customReplacements || '').trim();
		if (hasNew || !legacy) return;

		const migrated = migrateLegacy(legacy);
		s.customRulesText = migrated.rulesText;
		s.protectedPhrasesText = migrated.protectedText;
		s.yoWordsText = migrated.yoText;
		await this.saveSettings();
		new Notice(t('notices.customMigrated'), 6000);
	}

	async saveSettings() {
		try {
			await this.saveData(this.settings);
		} catch (e) {
			// Вызывается как «void this.saveSettings()» из многих мест — гасим
			// ошибку, чтобы не было unhandled rejection.
			console.error('[ruTypographOB] saveSettings error:', e);
		}
	}

	/**
	 * Обновляет текущую локаль после смены языка.
	 * Вызывается из settings-tab при переключении dropdown.
	 * Обновляет статус-бар (единственный элемент вне settings-tab,
	 * который зависит от t()).
	 */
	async refreshLocale(): Promise<void> {
		setLocale(resolveLocale(this.settings.language));
		this.updateStatusBar();
	}
}
