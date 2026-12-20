const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const checkSite = require('../scripts/check-site')

function createSite(context, html) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-site-test-'))
  context.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.writeFileSync(path.join(root, '_config.yml'), 'url: https://example.org\n')
  const output = path.join(root, 'public')
  const write = (name, text) => {
    const file = path.join(output, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const extension = path.extname(name).toLowerCase()
    const imageSignatures = {
      '.jpg': 'ffd8ff000000000000000000',
      '.png': '89504e470d0a1a0a00000000',
      '.webp': '524946460000000057454250'
    }
    const content = Buffer.isBuffer(text)
      ? text
      : imageSignatures[extension]
        ? Buffer.from(imageSignatures[extension], 'hex')
        : text
    fs.writeFileSync(file, content)
  }
  write('index.html', html)
  write('404.html', '')
  write('search.xml', '<search/>')
  write('CNAME', 'example.org')
  write('js/global-aplayer-playlist.js', 'window.GLOBAL_APLAYER_PLAYLIST = []')
  return { write, check: () => checkSite(root) }
}

test('test_site_valid_local_references_and_external_urls_pass', context => {
  const site = createSite(context, '<a href="/about/?mode=1#name">关于</a><img src="https://other.example/photo.jpg">')
  site.write('about/index.html', '<img src="../%E5%9B%BE.png">')
  site.write('图.png', 'image')
  assert.doesNotThrow(site.check)
})

test('test_site_double_encoded_image_is_reported', context => {
  const site = createSite(context, '<img src="/%25E5%259B%25BE.png">')
  site.write('图.png', 'image')
  assert.throws(site.check, /%E5%9B%BE.png/)
})

test('test_site_missing_background_image_is_reported', context => {
  const site = createSite(context, '<header style="background-image: url(/missing.png)"></header>')
  assert.throws(site.check, /missing.png/)
})

test('test_site_missing_lyric_reference_is_reported', context => {
  const site = createSite(context, '')
  site.write('music/song.mp3', 'audio')
  site.write('cover.jpg', 'image')
  site.write('music/lyrics/song.lrc', '[00:01.00]歌词')
  const songs = [{ url: '/music/song.mp3', cover: '/cover.jpg' }]
  site.write('js/global-aplayer-playlist.js', 'window.GLOBAL_APLAYER_PLAYLIST = ' + JSON.stringify(songs))
  assert.throws(site.check, /Missing playlist reference/)
})

test('test_site_image_format_mismatch_is_reported', context => {
  const site = createSite(context, '')
  site.write('wrong.png', Buffer.from('ffd8ff000000000000000000', 'hex'))
  assert.throws(site.check, /Image contents do not match their extension/)
})

test('test_site_missing_css_background_is_reported', context => {
  const site = createSite(context, '')
  site.write('css/theme.css', '.hero { background: url("/missing-background.png") }')
  assert.throws(site.check, /missing-background.png/)
})
