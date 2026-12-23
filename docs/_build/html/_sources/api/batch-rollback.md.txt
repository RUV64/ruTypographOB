# `batch/rollback`

Исходный файл: `src/batch/rollback.ts`

Откат пакетной обработки (RFC 0001, Фаза 7).

Восстанавливает файлы из резервных копий в tmp. Файлы, изменённые вручную
после обработки (sha не совпадает с afterSha), пропускаются, если не
передан `force: true`.

Чтение/запись передаются вызывающим кодом. Node.js (crypto) доступен только
в десктоп-приложении — обращаемся под `Platform.isDesktop` (см. manifest.ts).

## Экспорт

### интерфейс `RollbackIO`

```typescript
export interface RollbackIO
```

### интерфейс `RollbackResult`

```typescript
export interface RollbackResult
```

### функция `sha256`

```typescript
export function sha256(text: string): string
```

### функция `rollbackManifest`

```typescript
export async function rollbackManifest( manifest: BatchManifest, io: RollbackIO, options: { force?: boolean; backupRoot?: string } = {} ): Promise<RollbackResult>
```
