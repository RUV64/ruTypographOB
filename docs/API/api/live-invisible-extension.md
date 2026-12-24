# `live/invisible-extension`

Исходный файл: `src/live/invisible-extension.ts`

CM6-расширение: неразрушающая подсветка невидимых символов (релиз 3.0, §5).

Показывает NBSP и SHY прямо в редакторе, не меняя текст. Работает по видимым
диапазонам — производительность на больших файлах не страдает.

Включение — через модульный флаг `setInvisibleEnabled` (без Compartment):
ViewPlugin пересобирает декорации при каждом обновлении, поэтому смена
настройки применяется сразу после ближайшего обновления редактора.

CodeMirror поставляется Obsidian и помечен external в esbuild.

## Экспорт

### функция `setInvisibleEnabled`

```typescript
export function setInvisibleEnabled(value: boolean): void
```

Включает/выключает подсветку (читается ViewPlugin при обновлении).

### константа `invisibleCharsExtension`

```typescript
export const invisibleCharsExtension = ViewPlugin.fromClass(
```

Расширение редактора: подсветка NBSP/SHY.
