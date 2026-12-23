# `preview/diff`

Исходный файл: `src/preview/diff.ts`

Построчный и пословный diff для превью (RFC 0001, Фаза 3b).

Чистые функции без зависимостей и DOM — легко тестируются.
Для больших файлов есть защита от квадратичной сложности: если
произведение длин слишком велико, используется простое сравнение
«строка к строке» (как было в v1).

## Экспорт

### интерфейс `Segment`

```typescript
export interface Segment
```

Фрагмент строки: изменённый или нет (для пословной подсветки).

### интерфейс `DiffRow`

```typescript
export interface DiffRow
```

Строка diff: либо одинаковая, либо изменённая пара «было/стало».

### тип `DiffViewRow`

```typescript
export type DiffViewRow = DiffRow |
```

Строка представления: либо строка diff, либо пропуск неизменённых строк.

### функция `wordDiff`

```typescript
export function wordDiff(before: string, after: string): { before: Segment[]; after: Segment[] }
```

Пословный diff двух строк (пробелы сохраняются как отдельные токены).

### функция `diffLines`

```typescript
export function diffLines(before: string, after: string): DiffRow[]
```

Построчный diff (изменённые пары получают пословную подсветку).

### функция `withContext`

```typescript
export function withContext(rows: DiffRow[], context = 2): DiffViewRow[]
```

Сворачивает длинные участки неизменённых строк, оставляя контекст
вокруг изменений.

### функция `changedRowIndexes`

```typescript
export function changedRowIndexes(rows: DiffRow[]): number[]
```

Индексы изменённых строк (для навигации «предыдущее/следующее»).
