# 1. Обновите версию в manifest.json (например, на 1.3.0)
# 2. Добавьте запись в versions.json
# 3. Закоммитьте
git add manifest.json versions.json
git commit -m "chore: release 1.3.0"
git push
# 4. Создайте тег
git tag v1.3.0
git push origin v1.3.0

# GitHub Actions автоматически соберёт main.js и прикрепит main.js + manifest.json к релизу.
