import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
	test: {
		globals: true,
		environment: 'node',
		setupFiles: ['tests/setup.ts'],
		include: ['tests/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html'],
			include: ['src/**/*.ts'],
			exclude: [
				// Только типы, нет исполняемого кода
				'src/types.ts',
				// Только данные, покрыты через импорт
				'src/constants.ts',
				'src/defaults.ts',
				// UI, не тестируем unit-тестами
				'src/settings-tab.ts',
				'src/preview-modal.ts',
				'src/confirm-modal.ts',
				// Точка входа
				'main.ts'
			],
			thresholds: {
				lines: 80,
				functions: 80,
				branches: 75,
				statements: 80
			}
		}
	},
	resolve: {
		alias: {
			obsidian: resolve(__dirname, 'tests/_mocks/obsidian.ts')
		}
	}
});
