# `core/index`

Исходный файл: `src/core/index.ts`

Публичный headless-API ядра (релиз 3.0, §6 — задел на `@rutypograph/core`).

Всё экспортируемое здесь не зависит от Obsidian: чистые функции и данные,
пригодные для сторонних интеграций (Templater, скрипты, CI-проверка текста).

## Экспорт

### реэкспорт `processTypographText`

```typescript
export { processTypographText } from './processor';
```

### реэкспорт `ProcessingContext, ProcessingOptions`

```typescript
export type { ProcessingContext, ProcessingOptions } from './processor';
```

### реэкспорт `getEffectiveSettingsForMode, PIPELINE_TOGGLE_KEYS`

```typescript
export { getEffectiveSettingsForMode, PIPELINE_TOGGLE_KEYS } from './settings';
```

### реэкспорт `TypographyMode`

```typescript
export type { TypographyMode } from './settings';
```

### реэкспорт `PIPELINE, applyPipeline`

```typescript
export { PIPELINE, applyPipeline } from '../transforms';
```

### реэкспорт `RULES, STRUCTURAL_RULES, RULE_IDS`

```typescript
export { RULES, STRUCTURAL_RULES, RULE_IDS } from '../rules/registry';
```

### реэкспорт `DEFAULT_SETTINGS`

```typescript
export { DEFAULT_SETTINGS } from '../defaults';
```

### реэкспорт `SUPPORTED_LOCALES, DEFAULT_LOCALE, resolveLocale`

```typescript
export { SUPPORTED_LOCALES, DEFAULT_LOCALE, resolveLocale } from './locale';
```

### реэкспорт `SupportedLocale`

```typescript
export type { SupportedLocale } from './locale';
```

### реэкспорт `ProtectRange`

```typescript
export type { ProtectRange } from '../protect';
```

### реэкспорт `transformHtml, transformYaml, HTML_SKIPPED_ELEMENTS`

```typescript
export { transformHtml, transformYaml, HTML_SKIPPED_ELEMENTS } from './formats';
```

### реэкспорт `RushyfenSettings, Transform, TransformContext, StatEntry, YoDictionary`

```typescript
export type { RushyfenSettings, Transform, TransformContext, StatEntry, YoDictionary } from '../types';
```
