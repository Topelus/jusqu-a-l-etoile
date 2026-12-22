import { defineConfig } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'

// Outil de développement seulement : enregistre une capture du canvas (vérifications, image de partage).
const shot = {
  name: 'shot', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/__shot', (req, res) => {
      const chunks = []
      req.on('data', (c) => chunks.push(c)).on('end', () => {
        const name = new URL(req.url, 'http://x').searchParams.get('n').replace(/[^\w-]/g, '')
        mkdirSync('.shots', { recursive: true })
        writeFileSync(`.shots/${name}.jpg`, Buffer.concat(chunks)); res.end('ok')
      })
    })
  },
}
// L'image de partage doit avoir une adresse complète : Vercel fournit le domaine au moment du build (sinon SITE_URL).
const partage = {
  name: 'partage', apply: 'build',
  transformIndexHtml(html) {
    const h = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
    return h ? html.replace('content="./partage.jpg"', `content="${h.replace(/\/$/, '')}/partage.jpg"`) : html
  },
}
export default defineConfig({ plugins: [shot, partage], base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 } })
