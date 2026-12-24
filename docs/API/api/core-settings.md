# `core/settings`

Исходный файл: `src/core/settings.ts`

## Экспорт

### тип `TypographyMode`

```typescript
export type TypographyMode = 'hyphens-only' | 'full' | 'typography-only';
```

### константа `PIPELINE_TOGGLE_KEYS`

```typescript
export const PIPELINE_TOGGLE_KEYS: ReadonlySet<TransformToggleKey> = new Set(
```

Ключи правил, управляемых пайплайном (кроме alwaysOn).

### функция `getEffectiveSettingsForMode`

```typescript
export function getEffectiveSettingsForMode( settings: RushyfenSettings, mode: TypographyMode ): RushyfenSettings
```

Возвращает копию настроек для конкретного режима типографирования.
Исходный объект не мутируется.
