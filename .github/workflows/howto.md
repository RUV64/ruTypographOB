# Релиз плагина ruTypographOB

1. Обновите версию во всех файлах:
   - `package.json` → `"version": "X.Y.Z"`
   - `manifest.json` → `"version": "X.Y.Z"`
   - `versions.json` → добавьте `"X.Y.Z": "1.0.0"` (или актуальный `minAppVersion`)
2. Обновите `CHANGELOG.md` (перенесите изменения из `Unreleased` в секцию версии).
3. Проверьте сборку и тесты локально:
   ```bash
   pnpm install --frozen-lockfile
   pnpm test
   pnpm run build
   ```
4. Закоммитьте и отправьте изменения:
   ```bash
   git add package.json manifest.json versions.json CHANGELOG.md
   git commit -m "chore: release X.Y.Z"
   git push
   ```
5. Создайте и отправьте тег:
   ```bash
   git tag X.Y.Z
   git push origin X.Y.Z
   ```

## Артефакты релиза

После `pnpm run build` (production) формируются:
- `release/rutypograph-ob-v.X.Y.Z/rutypograph-ob/` — папка плагина (`main.js`, `manifest.json`, `data/`, `locales/`, `styles.css` при наличии)
- `release/rutypograph-ob-v.X.Y.Z.zip` — архив, внутри которого находится папка `rutypograph-ob`

GitHub Actions workflow `Release` автоматически собирает проект по тегу `*` и прикрепляет к GitHub Release:
- `release/rutypograph-ob-v.X.Y.Z.zip`
- `release/rutypograph-ob-v.X.Y.Z/rutypograph-ob/main.js`
- `release/rutypograph-ob-v.X.Y.Z/rutypograph-ob/manifest.json`
- `release/rutypograph-ob-v.X.Y.Z/rutypograph-ob/styles.css` (если файл существует)
