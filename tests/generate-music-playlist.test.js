const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const test = require('node:test')

const GENERATOR = path.resolve(__dirname, '../scripts/generate-music-playlist.js')
const SONG = '歌手 - 歌曲 #1'
const VALID_LYRIC = '[00:01.00]第一行\n[00:02.50]第二行\n'

function createProject(context) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-music-test-'))
  context.after(() => fs.rmSync(root, { recursive: true, force: true }))
  for (const dir of ['scripts', 'source/js', 'source/music/lyrics', 'imported-lyrics']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true })
  }
  const script = path.join(root, 'scripts/generate-music-playlist.js')
  fs.copyFileSync(GENERATOR, script)
  fs.writeFileSync(path.join(root, `source/music/${SONG}.mp3`), Buffer.alloc(10))

  return {
    root,
    run() {
      const result = spawnSync(process.execPath, [script], {
        encoding: 'utf8',
        env: { ...process.env, LYRIC_SOURCE_DIR: path.join(root, 'imported-lyrics') }
      })
      assert.equal(result.status, 0, result.stderr)
      const text = fs.readFileSync(path.join(root, 'source/js/global-aplayer-playlist.js'), 'utf8')
      return { songs: JSON.parse(text.slice(text.indexOf('=') + 1)), stderr: result.stderr }
    }
  }
}

test('test_lyrics_missing_external_directory_preserves_local_lyrics', context => {
  const project = createProject(context)
  fs.rmdirSync(path.join(project.root, 'imported-lyrics'))
  fs.writeFileSync(path.join(project.root, `source/music/lyrics/${SONG}.lrc`), VALID_LYRIC)
  const { songs } = project.run()
  assert.equal(songs.length, 1)
  assert.equal(songs[0].lrc, `/music/lyrics/${encodeURIComponent(SONG)}.lrc`)
})

test('test_lyrics_valid_external_file_imports_timed_lines', context => {
  const project = createProject(context)
  fs.writeFileSync(path.join(project.root, `imported-lyrics/${SONG}.lrc`), `[ar:歌手]\n${VALID_LYRIC}`)
  const { songs } = project.run()
  assert.ok(songs[0].lrc)
  assert.equal(fs.readFileSync(path.join(project.root, `source/music/lyrics/${SONG}.lrc`), 'utf8'), VALID_LYRIC)
})

test('test_lyrics_invalid_external_file_keeps_valid_local_file', context => {
  const project = createProject(context)
  fs.writeFileSync(path.join(project.root, `imported-lyrics/${SONG}.lrc`), '[ar:歌手]\n')
  const localFile = path.join(project.root, `source/music/lyrics/${SONG}.lrc`)
  fs.writeFileSync(localFile, VALID_LYRIC)
  const { songs } = project.run()
  assert.ok(songs[0].lrc)
  assert.equal(fs.readFileSync(localFile, 'utf8'), VALID_LYRIC)
})

test('test_lyrics_missing_everywhere_reports_missing_lyrics', context => {
  const project = createProject(context)
  const { songs, stderr } = project.run()
  assert.equal(songs[0].lrc, undefined)
  assert.match(stderr, /Missing lyrics/)
})

test('test_playlist_special_characters_are_encoded_in_paths', context => {
  const project = createProject(context)
  const { songs } = project.run()
  assert.equal(songs[0].url, `/music/${encodeURIComponent(SONG)}.mp3`)
})

test('test_playlist_empty_music_directory_generates_empty_array', context => {
  const project = createProject(context)
  fs.unlinkSync(path.join(project.root, `source/music/${SONG}.mp3`))
  assert.deepEqual(project.run().songs, [])
})
