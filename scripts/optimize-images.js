const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')

// Keep published image paths valid for bookmarks and cached pages.
const coverPattern = /^images\/covers\/[^/]+\.(?:jpe?g|png|webp)$/i
const largeBackgrounds = new Set(['images/loading-cover.png', 'images/jianlai.png', 'images/wallpar (1).png'])

function renditionPath(url, width) {
  return '/images/previews/' + width + '/' + path.posix.basename(url) + '.webp'
}

hexo.extend.helper.register('cover_preview', (url, width) => {
  if (typeof url !== 'string' || !url.startsWith('/') || !coverPattern.test(url.slice(1))) return url
  return renditionPath(url, width)
})

hexo.extend.filter.register('after_generate', () => {
  for (const route of hexo.route.list()) {
    const isCover = coverPattern.test(route)
    if (!isCover && !largeBackgrounds.has(route)) continue

    const input = path.join(hexo.source_dir, route)
    if (!fs.existsSync(input)) continue
    const resized = width => sharp(input).rotate().resize({ width, withoutEnlargement: true })

    hexo.route.set(route, async () => {
      const image = resized(1600)
      const extension = path.extname(route).toLowerCase()
      if (extension === '.png') image.png({ palette: true, quality: 90, effort: 2 })
      else if (extension === '.webp') image.webp({ quality: 82 })
      else image.jpeg({ quality: 82, progressive: true })

      const compressed = await image.toBuffer()
      return compressed.length < fs.statSync(input).size ? compressed : fs.readFileSync(input)
    })

    if (isCover) {
      for (const width of [320, 800]) {
        hexo.route.set(renditionPath(route, width).slice(1), () =>
          resized(width).webp({ quality: 80 }).toBuffer())
      }
    }
  }
})
