import { defineConfig } from 'vite';
import fg from 'fast-glob';
import { resolve } from 'node:path';

export default defineConfig({
    // Chemin de base
    base: './',

    // Alias des chemins
    resolve: {
        alias: {
            '@': resolve(import.meta.dirname, 'src'),
        },
    },

    // Configuration de compilation
    build: {
        outDir: 'dist',

        rollupOptions: {
            input: Object.fromEntries(
                fg.sync([
                    '*.html',
                    'src/pages/**/*.html',
                    'src/test/**/*.html'
                ]).map(file => [
                    file.replace(/\.html$/, ''),
                    resolve(import.meta.dirname, file)
                ])
            ),
        },
    },
});