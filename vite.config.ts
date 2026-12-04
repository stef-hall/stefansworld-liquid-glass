import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/glass-effect-webgpu/' : '/',
  build: {
    rollupOptions: { input: { main: 'index.html', navDemo: 'nav-demo.html' } }
  },
  server: {
    port: 3000,
    open: true
  }
}))
