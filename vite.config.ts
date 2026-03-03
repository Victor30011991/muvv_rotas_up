import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  // Ajustado para o nome exato do seu repositório no GitHub
  base: '/muvv_rotas_up/', 
  
  plugins: [
    react(), 
    tailwindcss()
  ],
  
  resolve: {
    alias: {
      // Garante que os imports com '@/' continuem funcionando
      '@': path.resolve(__dirname, './src'),
    },
  },

  // Otimização para o build do GitHub Pages
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  }
})