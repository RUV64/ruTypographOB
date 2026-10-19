import * as esbuild from 'esbuild';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

async function main() {
  const ctx = await esbuild.context({
    entryPoints: ['main.ts'],
    bundle: true,
    format: 'cjs',
    target: 'es2018',
    logLevel: 'info',
    sourcemap: 'inline',
    outfile: 'main.js',
    external: ['obsidian'],
  });
  if (watch) {
    await ctx.watch();
  } else {
    await ctx.rebuild();
    await ctx.dispose();
  }
}
main();
