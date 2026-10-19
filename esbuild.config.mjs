import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

// Папка для готовых файлов плагина
const releaseDir = 'release/rushyfen';

// Создаём папку release/rushyfen, если её нет
if (!fs.existsSync(releaseDir)) {
	fs.mkdirSync(releaseDir, { recursive: true });
}

// Функция копирования вспомогательных файлов плагина
function copyPluginFiles() {
	const filesToCopy = ['manifest.json', 'styles.css'];
	
	for (const file of filesToCopy) {
		const sourcePath = path.join('.', file);
		const destPath = path.join(releaseDir, file);
		
		if (fs.existsSync(sourcePath)) {
			fs.copyFileSync(sourcePath, destPath);
			console.log(`✓ Скопирован файл: ${file}`);
		}
	}
}

async function main() {
	const ctx = await esbuild.context({
		entryPoints: ['main.ts'],
		bundle: true,
		format: 'cjs',
		target: 'es2018',
		logLevel: 'info',
		sourcemap: 'inline',
		// Выводим main.js в папку release/rushyfen
		outfile: path.join(releaseDir, 'main.js'),
		external: ['obsidian'],
	});

	// Копируем manifest.json и styles.css
	copyPluginFiles();

	if (watch) {
		await ctx.watch();
	} else {
		await ctx.rebuild();
		await ctx.dispose();
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
