const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const FILTER = path.resolve(__dirname, '../themes/butterfly/scripts/random_folder_cover.js')

test('test_post_covers_remain_stable_and_preserve_explicit_covers', context => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-cover-test-'))
  const source = path.join(root, 'source')
  const coverDirectory = path.join(source, 'images', 'covers')
  fs.mkdirSync(coverDirectory, { recursive: true })
  fs.writeFileSync(path.join(coverDirectory, 'first.jpg'), '')
  fs.writeFileSync(path.join(coverDirectory, 'second.webp'), '')
  fs.writeFileSync(path.join(coverDirectory, 'ignore.txt'), '')

  const previousHexo = global.hexo
  let beforePostRender
  global.hexo = {
    source_dir: source,
    extend: {
      filter: {
        register(name, callback) {
          if (name === 'before_post_render') beforePostRender = callback
        }
      }
    }
  }

  delete require.cache[require.resolve(FILTER)]
  require(FILTER)

  context.after(() => {
    delete require.cache[require.resolve(FILTER)]
    fs.rmSync(root, { recursive: true, force: true })
    if (previousHexo === undefined) delete global.hexo
    else global.hexo = previousHexo
  })

  assert.equal(typeof beforePostRender, 'function')

  const firstCover = beforePostRender({ source: '_posts/example.md' }).cover
  const repeatedCover = beforePostRender({ source: '_posts/example.md' }).cover
  assert.equal(firstCover, repeatedCover)
  assert.match(firstCover, /^\/images\/covers\/(first\.jpg|second\.webp)$/)

  const customPost = { source: '_posts/custom.md', cover: '/images/covers/custom.jpg' }
  assert.equal(beforePostRender(customPost).cover, customPost.cover)
  assert.equal(beforePostRender({ source: '_posts/no-cover.md', cover: false }).cover, false)

  fs.unlinkSync(path.join(coverDirectory, 'first.jpg'))
  fs.unlinkSync(path.join(coverDirectory, 'second.webp'))
  fs.unlinkSync(path.join(coverDirectory, 'ignore.txt'))
  assert.equal(beforePostRender({ source: '_posts/empty.md' }).cover, '')
})
