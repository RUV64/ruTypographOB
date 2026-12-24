# `rules/presets`

Исходный файл: `src/rules/presets.ts`

Пресеты настроек, производные от реестра правил (RFC 0001, Фаза 4).

Логика не изменилась по сравнению с прежней (вычисление из DEFAULT_SETTINGS):
набираем все enable-флаги правил + несколько не-правил и применяем
одинаковые переопределения. Результат зафиксирован снапшотом
tests/rules-presets.test.ts.

## Экспорт

### константа `PRESET_IDS`

```typescript
export const PRESET_IDS: readonly PresetId[] = ['strict', 'soft', 'publishing', 'hyphens-only'];
```

### функция `getPresetValues`

```typescript
export function getPresetValues(name: string): Partial<RushyfenSettings>
```

Возвращает частичные настройки для пресета (как раньше — вычислением).
