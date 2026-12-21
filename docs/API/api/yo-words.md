# `yo-words`

Исходный файл: `src/yo-words.ts`

Пользовательский словарь ёфикатора: добавление слов (релиз 3.0, §4).

Слово приводится к паре `е-форма -> ё-форма` и дописывается в список
«Свои ё-слова» (`yoWordsText`). Дубликаты не добавляются. Модуль headless.

## Экспорт

### интерфейс `AddYoWordResult`

```typescript
export interface AddYoWordResult
```

### функция `toYoRule`

```typescript
export function toYoRule(word: string): string | null
```

Готовит строку правила для слова с «ё».

### функция `addYoWord`

```typescript
export function addYoWord(current: string, word: string): AddYoWordResult
```

Добавляет слово в текст «Свои ё-слова», если его там ещё нет.

### функция `mergeYoWords`

```typescript
export function mergeYoWords(current: string, incoming: string): { text: string; added: number }
```

Объединяет текущий список «своих ё-слов» с импортированным (по строкам).
Пустые строки и комментарии `#` пропускаются; дубликаты не добавляются.

### функция `listYoWords`

```typescript
export function listYoWords(text: string): string[]
```

Строки «своих ё-слов» без пустых строк и комментариев.

### функция `removeYoWord`

```typescript
export function removeYoWord(text: string, line: string): string
```

Удаляет строку из списка «своих ё-слов».
