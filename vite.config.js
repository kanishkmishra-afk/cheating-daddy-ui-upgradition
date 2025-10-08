import { defineConfig } from 'vite';

export default defineConfig({
    root: 'src',
    base: './',
    server: {
        port: 5173,
    },
    build: {
        outDir: '../dist-renderer',
        emptyOutDir: true,
    },
});
