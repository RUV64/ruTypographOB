/**
 * Оркестратор применения типографики.
 *
 * Три режима:
 *   • hyphens-only    — только мягкие переносы (без превью, без остальных правил);
 *   • full            — полный пайплайн (все включённые в настройках правила);
 *   • typography-only — всё, кроме мягких переносов.
 *
 * Общая схема для всех режимов:
 *   выделение или весь файл
 *      → processTypographText (protect → normalize → pipeline → restore)
 *      → превью-модалка (опционально)
 *      → replaceEditorContent / replaceSelection
 *
 * Хост передаёт зависимости (settings, hypher, yoDictionary) —
 * типограф не создаёт их сам. Это позволяет тестировать
 * applyTypography с фейковым hypher без Obsidian App.
 */
import { App, Editor, Notice } from 'obsidian';
import type { Hypher } from './vendor/hypher';
import type { RushyfenSettings, YoDictionary, YoDictionaryStatus } from './types';
import { replaceEditorContent } from './editor';
import { PreviewModal } from './preview-modal';
import { ConfirmModal } from './confirm-modal';
import { addSoftHyphens } from './transforms/hyphens';
import { t } from './i18n';
import { processTypographText } from './core/processor';
import { createProcessingContext } from './core/context';
import { RULES } from './rules/registry';
import { parseFrontmatterProfile, parseCustomProfiles, parseFolderProfiles, resolveFolderProfile, parseTagProfiles, resolveTagProfile, collectNoteTags, applyProfile, PRESET_NAMES, type FrontmatterProfile, type ProfileMap } from './profiles';
import type { TypographyMode } from './core/settings';

export type { TypographyMode } from './core/settings';

/**
 * Что функциям нужно от плагина. Структурная типизация —
 * RuTypographOBPlugin автоматически подходит (у него есть app/settings/
 * hypher/yoDictionary/yoStatus/saveSettings).
 *
 * Явный интерфейс, а не `RushyfenPlugin` напрямую, позволяет:
 *   • тестировать без полного плагина;
 *   • переиспользовать код в других контекстах (например, batch-обработка).
 */
export interface TypographerHost {
	app: App;
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: YoDictionary;
	yoStatus: YoDictionaryStatus;
	saveSettings(): Promise<void>;
}

/**
 * Прогоняет текст через пайплайн без применения к редактору.
 * Возвращает новый текст + статистику (для превью).
 */
function runPipeline(
	host: TypographerHost,
	settings: RushyfenSettings,
	targetText: string,
	mode: TypographyMode,
	disabledRuleIds?: ReadonlySet<string>
): { text: string; stats: import('./types').StatEntry[] } {
	return processTypographText(
		targetText,
		createProcessingContext(
			{ settings, hypher: host.hypher, yoDictionary: host.yoDictionary },
			(detail: string) => new Notice(t('errors.regexError', { regex: detail }))
		),
		{ mode, disabledRuleIds }
	);
}

/**
 * Профиль заметки из frontmatter (`rutypograph: <preset|off>`), если включено.
 * Не бросает: frontmatter может быть недоступен.
 */
function readFrontmatterProfile(host: TypographerHost, custom: ProfileMap): FrontmatterProfile {
	if (!host.settings.enableFrontmatterProfiles) return null;
	try {
		const file = host.app.workspace.getActiveFile();
		if (!file) return null;
		const fm: Record<string, unknown> | undefined = host.app.metadataCache.getFileCache(file)?.frontmatter;
		const known = new Set<string>([...PRESET_NAMES, ...Object.keys(custom)]);
		return parseFrontmatterProfile(fm?.rutypograph, known);
	} catch {
		return null;
	}
}

/**
 * Применяет типографику в выбранном режиме.
 *
 * Порядок:
 *   1. Прочитать выделение или весь файл + позицию курсора.
 *   2. Если ёфикатор включён, но словарь пуст и в customReplacements
 *      нет ё-слов — предупредить (иначе пользователь удивляется,
 *      почему «елка» не стала «ёлкой»).
 *   3. Прогнать пайплайн.
 *   4. Если не изменилось — Notice «Изменений не найдено».
 *   5. Если превью включено и не hyphens-only — показать модалку.
 *   6. Иначе — применить сразу.
 */
export function applyTypography(host: TypographerHost, editor: Editor, mode: TypographyMode): void {
	const selection = editor.getSelection();
	const isSelection = selection.length > 0;
	const targetText = isSelection ? selection : editor.getValue();
	const cursor = editor.getCursor();

	// ─── Профиль заметки (frontmatter/папка, §3) ────────────────────────
	const customProfiles = parseCustomProfiles(host.settings.customProfilesJson || '');
	let profile = readFrontmatterProfile(host, customProfiles);
	if (!profile && host.settings.enableFrontmatterProfiles) {
		const file = host.app.workspace.getActiveFile();
		const cache = file ? host.app.metadataCache.getFileCache(file) : undefined;
		// Теги (более конкретно) → папка (шире).
		const tags = collectNoteTags(
			(cache?.frontmatter as { tags?: unknown } | undefined)?.tags,
			(cache?.tags ?? []).map((t) => t.tag)
		);
		profile = resolveTagProfile(tags, parseTagProfiles(host.settings.tagProfilesJson || ''));
		if (!profile) {
			const folder = file?.parent?.path ?? '';
			profile = resolveFolderProfile(folder, parseFolderProfiles(host.settings.folderProfilesJson || ''));
		}
	}
	if (profile === 'off') {
		new Notice(t('notices.skippedByFrontmatter'));
		return;
	}
	const effectiveSettings = applyProfile(host.settings, profile, customProfiles);

	// ─── Предупреждение о пустом словаре ёфикатора ──────────────────────
	// Проверка customReplacements: если там есть слово с «ё» (без `|`),
	// ёфикатор что-то сделает и без yo.json — не пугаем пользователя.
	// Регулярка: ^|\n, пробелы, не-#, не-!, не-|, символ [ёЁ].
	if (
		mode !== 'hyphens-only' &&
		effectiveSettings.enableYo &&
		host.yoDictionary.size === 0 &&
		!/(^|\n)\s*[^#!\n|]*[ёЁ]/.test(effectiveSettings.customReplacements || '')
	) {
		new Notice(t('notices.yoNotLoaded', { error: 'dictionary empty' }), 6000);
	}

	const { text, stats } = runPipeline(host, effectiveSettings, targetText, mode);

	// Если текст не изменился — не трогаем редактор вообще.
	// Это дешевле, чем replaceRange + замена undo-стека.
	if (text === targetText) {
		new Notice(t('notices.changesNotFound'));
		return;
	}

	const total = stats.reduce((sum, s) => sum + s.count, 0);

	// Замыкание apply() — вынесено, чтобы использовать и в модалке,
	// и в bypass-сценарии (без превью).
	const apply = () => {
		if (isSelection) {
			editor.replaceSelection(text);
		} else {
			replaceEditorContent(editor, text);
			// Восстановление курсора: после replaceRange позиция может
			// съехать (если текст стал короче/длиннее). try/catch —
			// на случай, если позиция за пределами файла.
			try { editor.setCursor(cursor); } catch { /* ignore */ }
		}
		new Notice(t('notices.applied', { count: total }));
	};

	// Превью пропускаем, если:
	//   • пользователь отключил его в настройках;
	//   • режим hyphens-only (счётчик будет крошечный, модалка избыточна).
	const skipPreview = !host.settings.showPreview || mode === 'hyphens-only';

	if (skipPreview) {
		apply();
		return;
	}

	new PreviewModal(
		host.app,
		targetText,
		text,
		stats,
		isSelection,
		apply,
		() => {
			// Чекбокс «Больше не показывать» в модалке.
			host.settings.showPreview = false;
			void host.saveSettings();
		},
		{
			// Список правил с флагами — для интерактивного превью.
			rules: RULES
				.filter((rule) => rule.enabledKey)
				.map((rule) => ({ id: rule.id, name: t(rule.titleKey ?? rule.name) })),
			recompute: (disabled) => runPipeline(host, effectiveSettings, targetText, mode, disabled)
		}
	).open();
}

/**
 * Удаление всех типографских символов из файла.
 *
 * ВАЖНО: деструктивно — удаляет ВСЕ &nbsp;/&shy;/\u00A0/\u00AD,
 * даже вставленные вручную. Сначала confirmation-модалка.
 *
 * Не использует protect() — команда позиционируется как «убрать всё»,
 * пользователь может случайно применить типографику к коду и хочет
 * почистить именно там.
 */
export function removeAllTypography(host: TypographerHost, editor: Editor): void {
	const originalText = editor.getValue();
	const cursor = editor.getCursor();
	let text = originalText;

	// Порядок: сначала длинные (HTML) строки, потом короткие (Unicode).
	text = text.replace(/&nbsp;/gi, ' ');
	text = text.replace(/&shy;/gi, '');
	text = text.replace(/\u00A0/g, ' ');
	text = text.replace(/\u00AD/g, '');

	if (text === originalText) {
		new Notice(t('notices.noSymbols'));
		return;
	}

	const removed = countRemoved(originalText);

	new ConfirmModal(
		host.app,
		t('confirm.removeAll.title'),
		t('confirm.removeAll.message', { count: removed }),
		t('confirm.removeAll.confirm'),
		t('confirm.removeAll.cancel'),
		() => {
			replaceEditorContent(editor, text);
			try { editor.setCursor(cursor); } catch { /* курсор мог устареть — не критично */ }
			new Notice(t('notices.removed', { count: removed }));
		}
	).open();
}

/** Считает, сколько NBSP/SHY/HTML-эквивалентов сейчас в тексте. */
function countRemoved(text: string): number {
	let n = 0;
	n += (text.match(/&nbsp;/gi) ?? []).length;
	n += (text.match(/&shy;/gi) ?? []).length;
	n += (text.match(/\u00A0/g) ?? []).length;
	n += (text.match(/\u00AD/g) ?? []).length;
	return n;
}

/** Реэкспорт для main.ts (чтобы не было глубоких импортов transforms/hyphens). */
export { addSoftHyphens };
