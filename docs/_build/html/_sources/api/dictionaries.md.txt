# `dictionaries`

Исходный файл: `src/dictionaries.ts`

Загрузка и разбор словаря ёфикатора (yo.json).

Формат: {"елка": "ёлка", "все": "всё", ...}.
Ключ  — слово с «е» (в нижнем регистре после нормализации);
значение — правильное написание с «ё».

Почему отдельный файл:
  • загрузка — это I/O через vault.adapter.read, а не чистая функция;
  • ошибки файловой системы не должны валить пайплайн —
    поэтому YoLoadResult содержит status с описанием ошибки;
  • в тестах loadYoDictionary мокается отдельно от transform'ов.

Плагин работает и без пользовательского файла: если yo.json недоступен,
вызывающий код (main.ts) подставляет встроенный компактный словарь
(src/yo-builtin.ts). Разбор текста общий — parseYoDictionary.

## Экспорт

### интерфейс `YoLoadResult`

```typescript
export interface YoLoadResult
```

Результат загрузки словаря: сам словарь + статус для UI.

### интерфейс `ParsedDictionary`

```typescript
export interface ParsedDictionary
```

Результат разбора текста словаря.

### функция `parseYoDictionary`

```typescript
export function parseYoDictionary(raw: string): ParsedDictionary
```

Разбирает текст словаря (JSON-объект слово→слово) в Map.

Правила нормализации: ключи — trim + нижний регистр; значения — trim;
пустые и нестроковые записи пропускаются. Ошибка возвращается строкой,
исключения наружу не летят: словарь опционален.

### функция `loadYoDictionary`

```typescript
export async function loadYoDictionary( app: App, baseDir: string, customPath: string ): Promise<YoLoadResult>
```

Загружает yo.json из <baseDir>/<customPath || 'data'>/yo.json.

* app        Obsidian App (для vault.adapter.read)
* baseDir    папка плагина (например, .obsidian/plugins/rutypograph-ob)
* customPath пользовательский путь относительно baseDir
                  (пустая строка → 'data')

Возвращает YoLoadResult. Ошибки:
  • файл не найден / недоступен → пустой словарь + error
  • некорректный JSON          → пустой словарь + error
  • JSON не объект             → пустой словарь + error

Функция НЕ бросает исключений: файл опционален, выше подставится бандл.
