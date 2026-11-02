// ─────────────────────────────────────────────────────────────────────────
// Типы для Hypher и паттернов русского языка.
//
// Зачем нужен этот файл:
//   1. Пакет `hypher` поставляется без собственных .d.ts.
//   2. Пакет `hyphenation.ru` тоже без типов.
//   3. Без этих объявлений TypeScript не сможет скомпилировать импорты
//      из main.ts, и придётся ставить @ts-ignore на каждый import.
//
// Важные тонкости:
//   • `export = Hypher` (CommonJS-стиль) требует `esModuleInterop: true`
//     в tsconfig.json — иначе `import Hypher from 'hypher'` упадёт.
//   • Интерфейс `Pattern` — внутренний для модуля `hypher`; его нельзя
//     импортировать из других declare-блоков через `import { Pattern }`.
//     Поэтому в `hyphenation.ru` тип описан локально, а не через импорт.
// ─────────────────────────────────────────────────────────────────────────

declare module 'hypher' {
    // Опции, которые принимает конструктор Hypher.
    // minPrefix/minSuffix — минимальное число символов слева/справа от переноса.
    // hyphenChar — символ, которым разделяются слоги в hyphenateText.
    // leftmin/rightmin — альтернативные имена тех же опций в TeX-нотации
    // (пакеты hyphenation.* экспортируют именно их).
    interface HypherOptions {
        minPrefix?: number;
        minSuffix?: number;
        hyphenChar?: string;
        leftmin?: number;
        rightmin?: number;
    }

    // «Сырые» паттерны в TeX-подобной нотации:
    //   { 'а1б': [1], 'аб2в': [2], ... }
    // Значения — массивы чисел, но Hypher читает только сумму/чётность.
    interface Pattern {
        [key: string]: number[];
    }

    // Обёртка, которую экспортируют пакеты hyphenation.*:
    //   { patterns: {...}, leftmin: 2, rightmin: 2 }
    // Hypher умеет принимать и «сырые» паттерны, и такую обёртку.
    interface PatternBundle {
        patterns: Pattern;
        leftmin?: number;
        rightmin?: number;
    }

    class Hypher {
        // Конструктор принимает либо «сырые» паттерны, либо обёртку.
        // Внутри Hypher сам разбирается: если есть .patterns — берёт его,
        // иначе использует переданный объект как паттерны напрямую.
        constructor(patterns: Pattern | PatternBundle, options?: HypherOptions);

        // Режет одно слово на слоги: 'программирование' → ['про','грам',...].
        // Не вставляет никаких символов — возвращает массив.
        hyphenate(word: string): string[];

        // Режет весь текст, вставляя hyphenChar (по умолчанию U+00AD — soft hyphen)
        // между слогами. Слова короче minLength не трогает.
        hyphenateText(text: string, minLength?: number): string;
    }

    export = Hypher;
}

// ─────────────────────────────────────────────────────────────────────────
// Типы для пакета hyphenation.ru.
//
// Пакет экспортирует объект-обёртку { patterns, leftmin?, rightmin? }.
// Тип описан локально (не через import из 'hypher'), потому что
// `export = Hypher` в первом модуле не даёт импортировать Pattern
// в другие declare-блоки — TS ругается «Module 'hypher' has no exported
// member 'Pattern'». Проверено на практике.
//
// Если ваш пакет экспортирует «сырые» паттерны без обёртки — замените
// тип на `const mod: { [key: string]: number[] };`. Проверить можно так:
//   node -e "console.log(Object.keys(require('hyphenation.ru')))"
// ─────────────────────────────────────────────────────────────────────────
declare module 'hyphenation.ru' {
    const mod: {
        patterns: { [key: string]: number[] };
        leftmin?: number;
        rightmin?: number;
    };
    export default mod;
}
