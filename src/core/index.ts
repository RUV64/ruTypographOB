/**
 * Публичный headless-API ядра (релиз 3.0, §6 — задел на `@rutypograph/core`).
 *
 * Всё экспортируемое здесь не зависит от Obsidian: чистые функции и данные,
 * пригодные для сторонних интеграций (Templater, скрипты, CI-проверка текста).
 */
export { processTypographText } from './processor';
export type { ProcessingContext, ProcessingOptions } from './processor';
export { createProcessingContext } from './context';
export type { ProcessingDeps } from './context';
export { getEffectiveSettingsForMode, PIPELINE_TOGGLE_KEYS } from './settings';
export type { TypographyMode } from './settings';

export { PIPELINE, applyPipeline } from '../transforms';
export { RULES, STRUCTURAL_RULES, RULE_IDS } from '../rules/registry';
export { DEFAULT_SETTINGS } from '../defaults';
export { SUPPORTED_LOCALES, DEFAULT_LOCALE, resolveLocale } from './locale';
export type { SupportedLocale } from './locale';
export type { ProtectRange } from '../protect';
export { transformHtml, transformYaml, HTML_SKIPPED_ELEMENTS } from './formats';

export type { RushyfenSettings, Transform, TransformContext, StatEntry, YoDictionary } from '../types';
