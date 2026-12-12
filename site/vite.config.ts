import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const proxy = { '/api': 'http://127.0.0.1:8000', '/media': 'http://127.0.0.1:8000' }
export default defineConfig({ plugins: [react()], server: { allowedHosts: true, proxy }, preview: { allowedHosts: true, proxy } })
