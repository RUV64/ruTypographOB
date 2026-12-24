# `batch/collect`

Исходный файл: `src/batch/collect.ts`

Сбор файлов для пакетной обработки (RFC 0001, Фаза 7).

Чистая логика без Obsidian и fs — легко тестируется.

## Экспорт

### функция `maskToRegExp`

```typescript
export function maskToRegExp(mask: string): RegExp
```

Преобразует маску (`templates/**`) в RegExp.

### функция `parseExcludes`

```typescript
export function parseExcludes(text: string): RegExp[]
```

Маски из многострочной строки настроек.

### функция `isExcluded`

```typescript
export function isExcluded(path: string, excludes: RegExp[]): boolean
```

### функция `collectMarkdownPaths`

```typescript
export function collectMarkdownPaths( allPaths: readonly string[], folder: string, recursive: boolean, excludes: RegExp[] = [] ): string[]
```

Отбирает markdown-файлы внутри папки.

* allPaths все md-пути vault
* folder   текущая папка (без завершающего слэша)
* recursive включать вложенные папки

### функция `folderOf`

```typescript
export function folderOf(path: string): string
```

Папка для файла («a/b/c.md» → «a/b»), либо '' для корня vault.
