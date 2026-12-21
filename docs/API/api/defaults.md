# `defaults`

Исходный файл: `src/defaults.ts`

Значения по умолчанию для всех настроек.

Используется в двух местах:
  1. Object.assign({}, DEFAULT_SETTINGS, await loadData()) при загрузке
     — новые поля из будущих версий автоматически получат дефолт;
  2. getPresetValues() в settings-tab.ts — перечисление ключей для
     сброса «все включить / все выключить».

Принципы выбора дефолтов:
  • безопасное по умолчанию: если правило может что-то сломать,
    оно выключено (arrows, math, dialogueDashes, wordRepeats);
  • частые пожелания включены (softHyphens, quotes, NBSP, даты);
  • спорные — выключены (enableYo — агрессивная замена е→ё,
    enableCommaBeforeConj — риск ложных срабатываний);
  • агрессивные opt-in правила: enableShortWordsJoin, enablePasteTypograph.

## Экспорт

### константа `DEFAULT_SETTINGS`

```typescript
export const DEFAULT_SETTINGS: RushyfenSettings
```
