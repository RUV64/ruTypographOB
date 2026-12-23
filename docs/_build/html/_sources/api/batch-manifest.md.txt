# `batch/manifest`

Исходный файл: `src/batch/manifest.ts`

Манифесты и резервные копии пакетной обработки (RFC 0001, Фаза 7).

Бэкапы — в системном tmp (не в vault, не в синхронизации):
  <tmp>/rutypograph-ob-backups/<id>.json      — манифест
  <tmp>/rutypograph-ob-backups/<id>/<path>    — копии «до»

Retention: N последних операций и лимит объёма; старые удаляются.

Node.js доступен только в десктоп-приложении Obsidian, поэтому к встроенным
модулям обращаемся под `Platform.isDesktop` (пакетная обработка — desktop-only;
сам модуль импортируется динамически под `Platform.isDesktopApp` в main.ts).

## Экспорт

### функция `defaultBackupRoot`

```typescript
export function defaultBackupRoot(): string
```

### функция `writeManifest`

```typescript
export function writeManifest(manifest: BatchManifest, root = defaultBackupRoot()): void
```

### функция `writeBackup`

```typescript
export function writeBackup(id: string, filePath: string, content: string, root = defaultBackupRoot()): void
```

### функция `readBackup`

```typescript
export function readBackup(id: string, filePath: string, root = defaultBackupRoot()): string | null
```

### функция `listManifests`

```typescript
export function listManifests(root = defaultBackupRoot()): BatchManifest[]
```

Манифесты, свежие сверху.

### функция `readManifest`

```typescript
export function readManifest(id: string, root = defaultBackupRoot()): BatchManifest | null
```

### функция `backupRootSize`

```typescript
export function backupRootSize(root = defaultBackupRoot()): number
```

### функция `pruneManifests`

```typescript
export function pruneManifests( maxRuns = 5, maxBytes = 50 * 1024 * 1024, root = defaultBackupRoot() ): void
```

Удаляет старые операции: оставляет не больше `maxRuns` и `maxBytes`.

### функция `clearManifests`

```typescript
export function clearManifests(root = defaultBackupRoot()): void
```
