# `yo-builtin`

Исходный файл: `src/yo-builtin.ts`

Встроенный словарь ёфикатора — частотное ядро.

Полный data/yo.json (58k слов, ~2,75 МиБ) в main.js не помещаем: встраиваем
лишь частотное ядро (~1–2 тыс. самых нужных ё-слов), сжатое gzip'ом
(см. scripts/generate-yo-bundle.mjs). Полный словарь пользователь может
скачать кнопкой в настройках.

Разбор идёт сразу в Map — без промежуточного объекта: именно Map нужен
трансформации ёфикатора для O(1)-поиска.

Распаковка:
  1. нативная DecompressionStream('gzip') — быстро, есть на десктопе
     и в Android WebView;
  2. фолбэк `fflate.gunzipSync` для окружений без DecompressionStream
     (например, iOS < 16.4).

Работа ленивая: строка распаковывается при первом обращении, поэтому
при выключенном ёфикаторе старт не страдает.

## Экспорт

### тип `YoDictionary`

```typescript
export type YoDictionary = Map<string, string>;
```

Словарь ёфикатора: слово с «е» → слово с «ё».

### константа `BUILTIN_YO_COUNT`

```typescript
export const BUILTIN_YO_COUNT = YO_COUNT;
```

Число слов во встроенном (частотном) словаре — доступно без распаковки.

### константа `FULL_YO_COUNT`

```typescript
export const FULL_YO_COUNT = YO_FULL_COUNT;
```

Число слов в полном словаре (скачивается отдельно).

### константа `BUILTIN_YO_SHA256`

```typescript
export const BUILTIN_YO_SHA256 = YO_SHA256;
```

sha256 файла data/yo.json — для проверки скачанного словаря.

### функция `parseYoCompact`

```typescript
export function parseYoCompact(text: string): YoDictionary
```

Разбирает компактный текст в Map. Экспортируется отдельно, чтобы тесты
могли проверять формат без распаковки.

Формат (секции разделены пустой строкой):
  • A: слово ровно с одной «е» → заменяем её на «ё»;
  • B: `слово<TAB>индекс` → меняем «е» по индексу;
  • C: `слово<TAB>значение` → берём значение как есть.

### функция `inflateGzip`

```typescript
export async function inflateGzip(bytes: Uint8Array): Promise<string>
```

gzip → строка. Приоритет у нативной DecompressionStream, фолбэк — fflate.

### функция `getBuiltinYoDictionary`

```typescript
export function getBuiltinYoDictionary(): Promise<YoDictionary>
```

Распаковывает и разбирает встроенный словарь (результат кэшируется).
