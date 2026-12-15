import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
    optimizeDeps: {
        exclude: ['maplibre-gl'],
    },
    resolve: {
        alias: {
            '@': path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'resources/jsx'),
            '@/': `${path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'resources/jsx')}/`,
        },
    },
    plugins: [
        laravel({
            input: ['resources/jsx/main.tsx'],
            refresh: true,
        }),
        react(),
    ],
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    maplibre: ['maplibre-gl'],
                },
            },
        },
    },
    test: {
        include: ['tests/Frontend/**/*.test.{ts,tsx}'],
    },
});