import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['lib/types/main/index.js', 'lib/types/preload/index.js'],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  target: 'es2024',
  fixedExtension: false,
  dts: false,
  clean: false,
  deps: {
    neverBundle: ['electron'],
  },
})
