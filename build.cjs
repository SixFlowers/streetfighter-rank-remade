const esbuild = require('esbuild');

esbuild.build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  outfile: 'lib/index.js',
  // 关键：koishi 作为外部依赖，不打包进来
  external: [
    'koishi',
    'koishi-plugin-puppeteer',
    // 下面这些是 koishi 的内部模块，也必须外部化
    '@koishijs/*',
    '@satorijs/*',
    'cordis',
    'cosmokit',
    'schemastery',
  ],
  // 不压缩，方便调试
  minify: false,
  // 保留所有注释
  keepNames: true,
  // 不生成 sourcemap（减小体积）
  sourcemap: false,
  // 允许 top-level return
  banner: {
    js: '/* Built with esbuild — koishi and its modules are external peer dependencies */',
  },
}).catch(() => process.exit(1));
