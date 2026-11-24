# Прогон тестов
```bash
npm install
npx tsc --noEmit
npm test
npm run test:coverage

# Первый прогон создаст снапшоты. Проверить diff перед коммитом:
git diff tests/__snapshots__/

# Если diff осмысленный — принять:
npm test -- -u

# Fuzz — быстрый
npm run fuzz

# Fuzz — долгий (10k итераций + 10 МБ)
npm run fuzz:long

# Fuzz — воспроизвести конкретный seed
npm run fuzz -- --seed 12345

# Benchmarks
npm run bench
