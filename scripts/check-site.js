const fs = require('node:fs')
const path = require('node:path')
const { Parser } = require('htmlparser2')
const yaml = require('js-yaml')

function checkImageFile(file, relativePath, errors) {
  const signatures = {
    '.jpg': buffer => buffer.readUInt16BE(0) === 0xffd8 && buffer[2] === 0xff,
    '.jpeg': buffer => buffer.readUInt16BE(0) === 0xffd8 && buffer[2] === 0xff,
    '.png': buffer => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    '.webp': buffer => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
  }
  const extension = path.extname(relativePath).toLowerCase()
  const matches = signatures[extension]
  if (!matches) return

  const contents = fs.readFileSync(file)
  if (contents.length < 12 || !matches(contents)) {
    errors.push('Image contents do not match their extension: ' + relativePath)
  }
}

function checkSite(root) {
  const config = yaml.load(fs.readFileSync(path.join(root, '_config.yml'), 'utf8'))
  const publicDir = path.resolve(root, config.public_dir || 'public')
  const site = new URL(config.url)
  const files = new Set(fs.readdirSync(publicDir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(publicDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')))
  const pages = [...files].filter(file => file.endsWith('.html'))
  const errors = []
  let references = 0

  for (const file of files) {
    if (/\.(?:jpe?g|png|webp)$/i.test(file)) checkImageFile(path.join(publicDir, file), file, errors)
  }

  function checkReference(value, page) {
    if (!value || value.startsWith('#')) return
    let target
    try {
      const url = new URL(value, new URL(page, site))
      if (url.origin !== site.origin) return
      target = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    } catch {
      errors.push(page + ' has a malformed URL: ' + value)
      return
    }

    references++
    const index = target ? target.replace(/\/?$/, '/index.html') : 'index.html'
    if (!files.has(target) && !files.has(index)) errors.push(page + ' -> ' + target)
  }

  for (const required of ['index.html', '404.html', 'search.xml', 'CNAME', 'js/global-aplayer-playlist.js']) {
    if (!files.has(required)) errors.push('Missing output: ' + required)
  }

  for (const page of pages) {
    const parser = new Parser({
      onopentag(tag, attributes) {
        for (const key of ['href', 'src', 'poster', 'data-src', 'data-lazy-src']) {
          if (attributes[key]) checkReference(attributes[key], page)
        }
        if (attributes.style) {
          for (const match of attributes.style.matchAll(/url\(\s*['"]?([^'"()]+?)['"]?\s*\)/gi)) {
            checkReference(match[1], page)
          }
        }
      }
    })
    parser.end(fs.readFileSync(path.join(publicDir, page), 'utf8'))
  }

  for (const style of [...files].filter(file => file.endsWith('.css'))) {
    const text = fs.readFileSync(path.join(publicDir, style), 'utf8')
    for (const match of text.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)) {
      checkReference(match[2], style)
    }
  }

  const playlist = 'js/global-aplayer-playlist.js'
  let songs = []
  if (files.has(playlist)) {
    const text = fs.readFileSync(path.join(publicDir, playlist), 'utf8')
    songs = JSON.parse(text.replace(/^\s*window\.GLOBAL_APLAYER_PLAYLIST\s*=\s*/, '').replace(/;?\s*$/, ''))
    const tracks = [...files].filter(file => /^music\/[^/]+\.mp3$/i.test(file))
    if (tracks.length !== songs.length) errors.push('Playlist track count differs from the published MP3 count')
    for (const song of songs) {
      checkReference(song.url, playlist)
      checkReference(song.cover, playlist)
      if (song.lrc) checkReference(song.lrc, playlist)
      else {
        const lyric = 'music/lyrics/' + path.posix.basename(decodeURIComponent(song.url)).replace(/\.mp3$/i, '.lrc')
        if (files.has(lyric) && /^\s*\[\d{2}:\d{2}/m.test(fs.readFileSync(path.join(publicDir, lyric), 'utf8'))) {
          errors.push('Missing playlist reference: ' + lyric)
        }
      }
    }
  }

  if (errors.length) throw new Error('Site check failed:\n' + errors.join('\n'))
  console.log('Checked ' + pages.length + ' pages, ' + references + ' local references and ' + songs.length + ' songs.')
}

if (require.main === module) {
  try {
    checkSite(path.resolve(__dirname, '..'))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

module.exports = checkSite
