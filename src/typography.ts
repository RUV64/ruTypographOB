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
 *      → protect (маскировка)
 *      → toUnicode (нормализация NBSP/SHY)
 *      → applyPipeline (трансформации)
 *      → fromUnicode (обратная нормализация)
 *      → restore (раскрытие плейсхолдеров)
 *      → превью-модалка (опционально)
 *      → replaceEditorContent / replaceSelection
 *
 * Хост передаёт зависимости (settings, hypher, yoDictionary) —
 * типограф не создаёт их сам. Это позволяет тестировать
 * applyTypography с фейковым hypher без Obsidian App.
 */
import { App, Editor, Notice } from 'obsidian';
import type { Hypher } from './vendor/hypher';
import type { RushyfenSettings, YoDictionaryStatus } from './types';
import { protect } from './protect';
import { toUnicode, fromUnicode } from './format';
import { replaceEditorContent } from './editor';
import { applyPipeline } from './transforms';
import { PreviewModal } from './preview-modal';
import { ConfirmModal } from './confirm-modal';
import { addSoftHyphens } from './transforms/hyphens';
import { t } from './i18n';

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
	yoDictionary: Record<string, string>;
	yoStatus: YoDictionaryStatus;
	saveSettings(): Promise<void>;
}

export type TypographyMode = 'hyphens-only' | 'full' | 'typography-only';

/**
 * Прогоняет текст через пайплайн без применения к редактору.
 * Возвращает новый текст + статистику (для превью).
 *
 * Режим регулируется через effectiveSettings — временную копию
 * настроек, где:
 *   • hyphens-only    → все boolean-правила кроме enableSoftHyphens = false;
 *   • typography-only → enableSoftHyphens = false;
 *   • full            → без изменений.
 *
 * Копия нужна, чтобы не менять this.settings (иначе следующий вызов
 * «Применить типографику» унаследовал бы ослабленные настройки).
 */
function runPipeline(
	host: TypographerHost,
	targetText: string,
	mode: TypographyMode
): { text: string; stats: import('./types').StatEntry[] } {
	const { masked, restore } = protect(
		targetText,
		host.settings.customReplacements || ''
	);
	let text = toUnicode(masked);

	// ─── Настройки «на один вызов» ──────────────────────────────────────
	const effectiveSettings: RushyfenSettings = { ...host.settings };

	if (mode === 'hyphens-only') {
		// Выключаем ВСЕ boolean-правила, кроме enableSoftHyphens.
		// `as unknown as Record<string, boolean>` — обход TS,
		// потому что в RushyfenSettings есть не-boolean поля (minWordLength,
		// customReplacements, language, yoDictionaryPath, liveTriggerChars).
		// Проверка typeof === 'boolean' гарантирует, что мы трогаем
		// только тумблеры, но TS не выводит это из keyof.
		for (const k of Object.keys(effectiveSettings) as (keyof RushyfenSettings)[]) {
			if (typeof effectiveSettings[k] === 'boolean' && k !== 'enableSoftHyphens') {
				(effectiveSettings as unknown as Record<string, boolean>)[k] = false;
			}
		}
		effectiveSettings.enableSoftHyphens = true;
	} else if (mode === 'typography-only') {
		effectiveSettings.enableSoftHyphens = false;
	}

	const { text: transformed, stats } = applyPipeline(text, {
		settings: effectiveSettings,
		hypher: host.hypher,
		yoDictionary: host.yoDictionary
	});

	text = fromUnicode(transformed, host.settings.useUnicodeEntities);
	text = restore(text);
	return { text, stats };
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

	// ─── Предупреждение о пустом словаре ёфикатора ──────────────────────
	// Проверка customReplacements: если там есть слово с «ё» (без `|`),
	// ёфикатор что-то сделает и без yo.json — не пугаем пользователя.
	// Регулярка: ^|\n, пробелы, не-#, не-!, не-|, символ [ёЁ].
	if (
		mode !== 'hyphens-only' &&
		host.settings.enableYo &&
		Object.keys(host.yoDictionary).length === 0 &&
		!/(^|\n)\s*[^#!\n|]*[ёЁ]/.test(host.settings.customReplacements || '')
	) {
		new Notice(t('notices.yoNotLoaded', { error: 'dictionary empty' }), 6000);
	}

	const { text, stats } = runPipeline(host, targetText, mode);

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
		async () => {
			// Чекбокс «Больше не показывать» в модалке.
			host.settings.showPreview = false;
			await host.saveSettings();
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
			try { editor.setCursor(cursor); } catch {}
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
