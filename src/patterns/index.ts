/**
 * Паттерны русского языка для vendor-Hypher.
 *
 * Источник: hyphenation.ru (MIT, из TeX hyphenation patterns).
 * Файл src/patterns/ru.json сгенерирован командой:
 *   node -e "const p = require('hyphenation.ru'); require('fs').writeFileSync('src/patterns/ru.json', JSON.stringify(p))"
 *
 * Если hypher/hyphenation.ru обновится — перегенерировать ru.json
 * и прогнать `pnpm test` (тест vendor-hypher).
 */
import ruPatterns from './ru.json';

export const RUSSIAN_PATTERNS = ruPatterns;
