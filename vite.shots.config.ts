import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// for screenshots while files are being written into public/: no reload on them
export default defineConfig({ plugins: [react()], server: { watch: { ignored: ['**/public/ground/**', '**/_data/**'] } } })
