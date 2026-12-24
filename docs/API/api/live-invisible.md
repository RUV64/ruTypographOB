# `live/invisible`

Исходный файл: `src/live/invisible.ts`

Поиск невидимых символов для подсветки в редакторе (релиз 3.0, §5).

Чистая функция без зависимостей от CodeMirror/Obsidian — тестируется отдельно.
Возвращает позиции NBSP/SHY в тексте (с учётом смещения фрагмента).

## Экспорт

### интерфейс `InvisibleRange`

```typescript
export interface InvisibleRange
```

### функция `findInvisibleRanges`

```typescript
export function findInvisibleRanges(text: string, offset = 0): InvisibleRange[]
```
