# `profiles`

Исходный файл: `src/profiles.ts`

Профили заметок через frontmatter (релиз 3.0, §3).

Если включена настройка `enableFrontmatterProfiles`, при обработке заметки
читается ключ `rutypograph` во frontmatter:
  • встроенный пресет: `strict` | `soft` | `publishing` | `hyphens-only`;
  • пользовательский профиль из `customProfilesJson`;
  • `off` — не обрабатывать заметку.

Модуль headless: не импортирует `obsidian`, легко тестируется.

## Экспорт

### константа `PRESET_NAMES`

```typescript
export const PRESET_NAMES: readonly PresetId[] = ['strict', 'soft', 'publishing', 'hyphens-only'];
```

Встроенные имена пресетов.

### тип `ProfileMap`

```typescript
export type ProfileMap = Record<string, Partial<RushyfenSettings>>;
```

Пользовательские профили: имя → частичные настройки.

### тип `FrontmatterProfile`

```typescript
export type FrontmatterProfile = string | null;
```

### функция `parseCustomProfiles`

```typescript
export function parseCustomProfiles(json: string): ProfileMap
```

Разбирает JSON пользовательских профилей. Возвращает только объекты;
некорректный JSON или иная форма → пустая карта (не бросаем).

### функция `parseFrontmatterProfile`

```typescript
export function parseFrontmatterProfile( value: unknown, known: ReadonlySet<string> = new Set(PRESET_NAMES) ): FrontmatterProfile
```

Разбирает значение frontmatter `rutypograph` с учётом известных имён
(встроенные пресеты + пользовательские профили).

### функция `applyProfile`

```typescript
export function applyProfile( settings: RushyfenSettings, profile: FrontmatterProfile, custom: ProfileMap = {} ): RushyfenSettings
```

Возвращает эффективные настройки для профиля: встроенный пресет + переопределения
пользовательского профиля (последние приоритетнее). `off`/`null` не меняют настройки.

### функция `parseFolderProfiles`

```typescript
export function parseFolderProfiles(json: string): Record<string, string>
```

Разбирает JSON соответствия «папка → профиль».
Ключи нормализуются без завершающего слэша; пустые значения отбрасываются.

### функция `resolveFolderProfile`

```typescript
export function resolveFolderProfile(folder: string, map: Record<string, string>): string | null
```

Профиль для папки: самый длинный подходящий префикс (или null).
