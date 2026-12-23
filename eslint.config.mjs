/**
 * Официальный линтер каталога Obsidian (eslint-plugin-obsidianmd).
 *
 * Это «scanner-equivalent» конфигурация из документации плагина:
 * docs/configuration.md → «Community plugin scanner configuration».
 * Она воспроизводит проверку, которую каталог Obsidian выполняет при
 * ревью плагинов (включая запрет `require()`-импортов и обращений к
 * Node-модулям вне `Platform.isDesktop`).
 *
 * Запускать из корня проекта: `pnpm run lint:obsidian`.
 * Это не замена oxlint (`pnpm run lint`) — наборы правил разные.
 *
 * Обновлять вместе с eslint-plugin-obsidianmd при апгрейде.
 */
import { defineConfig, globalIgnores } from 'eslint/config';
import obsidianmd from 'eslint-plugin-obsidianmd';

export default defineConfig([
	{
		languageOptions: {
			parserOptions: {
				projectService: true,
			},
		},
	},

	...obsidianmd.configs.recommended,

	{
		files: ['**/*.{ts,cts,mts,tsx,js,cjs,mjs,jsx}'],
		rules: {
			// Security — keep as errors
			'no-eval': 'error',
			'no-unsanitized/method': 'error',
			'no-unsanitized/property': 'error',
			'obsidianmd/regex-lookbehind': 'error',
			'obsidianmd/no-forbidden-elements': 'error',

			// Covered by TypeScript or too noisy
			'no-undef': 'off',
			'@typescript-eslint/no-unsafe-member-access': 'off',
			'@typescript-eslint/no-unsafe-assignment': 'off',
			'@typescript-eslint/no-unsafe-argument': 'off',
			'@typescript-eslint/no-unsafe-call': 'off',
			'@typescript-eslint/no-unsafe-return': 'off',
			'@typescript-eslint/restrict-template-expressions': 'off',
			'@typescript-eslint/no-base-to-string': 'off',
			'import/no-unresolved': 'off',

			// Old plugins should not change their command ids
			'obsidianmd/commands/no-command-in-command-id': 'off',
			'obsidianmd/commands/no-plugin-id-in-command-id': 'off',
		},
	},

	{
		// Security — implied eval, once per call: the core rule in JavaScript,
		// typescript-eslint's in TypeScript, where the recommended config turns the
		// core rule off. An "error" for the core rule in the block above would turn
		// it back on in TypeScript and report each call twice.
		files: ['**/*.{js,cjs,mjs,jsx}'],
		rules: {
			'no-implied-eval': 'error',
		},
	},
	{
		files: ['**/*.{ts,cts,mts,tsx}'],
		rules: {
			'@typescript-eslint/no-implied-eval': 'error',
		},
	},

	{
		// Scanner handles this separately. It must be switched off under the glob
		// the rule actually runs on -- manifest.json matches no source glob, so an
		// "off" in the block above would not reach it.
		files: ['manifest.json'],
		rules: {
			'obsidianmd/validate-manifest': 'off',
		},
	},

	{
		// Scanner handles this separately. It must be switched off under the glob
		// the rule actually runs on -- LICENSE matches no source glob, so an "off"
		// in the block above would not reach it.
		files: ['LICENSE', 'LICENSE.md', 'LICENSE.txt'],
		rules: {
			'obsidianmd/validate-license': 'off',
		},
	},

	{
		// The scanner honours disable comments but does not report unused ones
		linterOptions: {
			reportUnusedDisableDirectives: 'off',
			reportUnusedInlineConfigs: 'off',
		},
	},

	globalIgnores([
		'main.js',
		'**/*.min.js',
		'**/{dist,build,out,release}/**/*.{js,cjs,mjs,jsx}',
		'node_modules',
		'dist',
		'build',
		'pkg',
		// Локальная добавка (в сканере каталога нет): HTML-отчёт покрытия
		// создаётся локально и в репозиторий не попадает (.gitignore).
		'coverage',
		'test-vault',
		'.obsidian',
		'**/.obsidian/**',
		'esbuild.config.mjs',
		'version-bump.mjs',
		'**/*.test.*',
		'**/*.tests.*',
		'**/*.spec.*',
		'**/*.specs.*',
		'**/test/**',
		'**/tests/**',
		'**/__tests__/**',
		'**/mocks/**',
		'**/__mocks__/**',
		'**/*.cjs',
		'**/*.mjs',
		'**/*.cts',
		'**/*.mts',
		'**/vite*',
		'**/scripts/**',
		'**/docs/**',
		'**/i18n/**',
		'**/i18next/**',
		'**/locale/**',
		'**/locales/**',
		'**/translations/**',
		'**/l10n/**',
		'.pnpm-store',
		'**/*.spec.ts',
		'**/testUtils**',
		'automation/**',
		'**/e2e/**',
		'**/e2e-tests/**',
		'**/*.e2e.*',
		'**/wdio.conf.*',
		'**/wdio.*.conf.*',
		'**/playwright.config.*',
		'**/{astro,babel,commitlint,docusaurus,esbuild,eslint,jest,oxlint,postcss,prettier,rolldown,rollup,stylelint,svelte,tailwind,tsdown,tsup,uno,webpack}.config.*',
		'**/{eslint,jest}.*.config.*',
		'**/jest.setup.*',
		'**/.{babelrc,eslintrc,mocharc,prettierrc}.*',
	]),
]);
