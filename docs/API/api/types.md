# `types`

Исходный файл: `src/types.ts`

Типы, общие для плагина.

Файл — только декларации, без исполняемого кода. TypeScript стирает
его целиком при компиляции, поэтому в coverage он показывает 0%
и исключён из порога в vitest.config.ts.

## Экспорт

### интерфейс `RushyfenSettings`

```typescript
export interface RushyfenSettings
```

Настройки плагина. Плоская структура намеренно:
  • удобно для Object.assign({}, DEFAULT, loaded) при загрузке;
  • удобно для keyof в createToggle;
  • вложенные объекты потребовали бы deep merge при апгрейде
    (а иначе загруженное перезаписало бы дефолт целиком).

Поля сгруппированы по логическим блокам через комментарии —
реальной группировки на уровне типа нет.

### интерфейс `TransformResult`

```typescript
export interface TransformResult
```

Результат одной трансформации.

  text  — новый текст (может совпадать со входным)
  count — сколько замен сделано (0 — не трогал)

Единый формат для всех transforms позволяет applyPipeline собирать
статистику без дублирования логики подсчёта.

### тип `YoDictionary`

```typescript
export type YoDictionary = Map<string, string>;
```

Словарь ёфикатора: слово с «е» → слово с «ё».

Именно Map (а не обычный объект) — это структура для O(1)-поиска,
которую использует трансформация ёфикатора. Встроенный словарь
разбирается сразу в Map, без промежуточного объекта.

### интерфейс `TransformContext`

```typescript
export interface TransformContext
```

Контекст одной трансформации.

### тип `Transform`

```typescript
export type Transform = (text: string, ctx: TransformContext) => TransformResult;
```

Сигнатура transform-функции.
Простые трансформации могут игнорировать ctx — TS позволяет
функции с меньшим числом параметров там, где ожидается большее.

### интерфейс `StatEntry`

```typescript
export interface StatEntry
```

Запись статистики для превью-модалки.

### интерфейс `YoDictionaryStatus`

```typescript
export interface YoDictionaryStatus
```

Состояние загрузки словаря ёфикатора (для UI).

### тип `TransformToggleKey`

```typescript
export type TransformToggleKey
```

Ключи настроек, которые управляют трансформациями.

Явный union вместо mapped type: читаемее в IDE, не включает
служебные поля (language, welcomeShown, showPreview, useUnicodeEntities
— это UI-настройки, а не трансформации).

Проверка при компиляции: если добавили новое поле в PIPELINE, но
забыли добавить в этот union — TS ругнётся.
