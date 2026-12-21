# Прогон тестов
```bash
pnpm install
pnpm exec tsc --noEmit
pnpm test
pnpm run test:coverage

# Первый прогон создаст снапшоты. Проверить diff перед коммитом:
git diff tests/__snapshots__/

# Если diff осмысленный — принять:
pnpm test -- -u

# Fuzz — быстрый
pnpm run fuzz

# Fuzz — долгий (10k итераций + 10 МБ)
pnpm run fuzz:long

# Fuzz — воспроизвести конкретный seed
pnpm run fuzz -- --seed 12345

# Benchmarks
pnpm run bench
