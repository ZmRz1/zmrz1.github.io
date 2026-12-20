const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const MUSIC_DIR = path.join(ROOT, 'source', 'music')
const LYRIC_SOURCE_DIR = process.env.LYRIC_SOURCE_DIR
const COVER_DIR = path.join(MUSIC_DIR, 'covers')
const LYRIC_DIR = path.join(MUSIC_DIR, 'lyrics')
const PLAYLIST_FILE = path.join(ROOT, 'source', 'js', 'global-aplayer-playlist.js')
const DEFAULT_COVER = '/images/123.jpg'

const ensureDir = dir => {
  fs.mkdirSync(dir, { recursive: true })
}

const toUrl = value => value.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')

const writeIfChanged = (filename, content) => {
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content)
  if (fs.existsSync(filename) && fs.readFileSync(filename).equals(buffer)) return

  const temporaryFile = `${filename}.${process.pid}.tmp`
  try {
    fs.writeFileSync(temporaryFile, buffer)
    fs.renameSync(temporaryFile, filename)
  } finally {
    if (fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile)
  }
}

const splitSongName = filename => {
  const basename = path.basename(filename, path.extname(filename))
  const separator = basename.indexOf(' - ')

  if (separator === -1) {
    return { artist: 'Unknown Artist', name: basename, basename }
  }

  return {
    artist: basename.slice(0, separator).trim(),
    name: basename.slice(separator + 3).trim(),
    basename
  }
}

const readSynchsafeInt = (buffer, offset) => (
  (buffer[offset] << 21) |
  (buffer[offset + 1] << 14) |
  (buffer[offset + 2] << 7) |
  buffer[offset + 3]
)

const frameSize = (buffer, offset, majorVersion) => {
  if (majorVersion === 4) return readSynchsafeInt(buffer, offset)

  return buffer.readUInt32BE(offset)
}

const findTerminator = (buffer, start, encoding) => {
  if (encoding === 1 || encoding === 2) {
    for (let i = start; i + 1 < buffer.length; i += 2) {
      if (buffer[i] === 0 && buffer[i + 1] === 0) return i + 2
    }

    return -1
  }

  const index = buffer.indexOf(0, start)
  return index === -1 ? -1 : index + 1
}

const extractCover = (mp3Path, basename) => {
  const buffer = fs.readFileSync(mp3Path)

  if (buffer.length < 10 || buffer.toString('ascii', 0, 3) !== 'ID3') return null

  const majorVersion = buffer[3]
  const tagSize = readSynchsafeInt(buffer, 6)
  let offset = 10
  const tagEnd = Math.min(buffer.length, 10 + tagSize)

  while (offset + 10 <= tagEnd) {
    const id = buffer.toString('ascii', offset, offset + 4)
    if (!id.trim() || /^\x00+$/.test(id)) break

    const size = frameSize(buffer, offset + 4, majorVersion)
    if (size <= 0 || offset + 10 + size > buffer.length) break

    if (id === 'APIC') {
      const frame = buffer.subarray(offset + 10, offset + 10 + size)
      const encoding = frame[0]
      const mimeEnd = frame.indexOf(0, 1)
      if (mimeEnd === -1) return null

      const mime = frame.toString('ascii', 1, mimeEnd).toLowerCase()
      const descStart = mimeEnd + 2
      const imageStart = findTerminator(frame, descStart, encoding)
      if (imageStart === -1 || imageStart >= frame.length) return null

      const ext = mime.includes('png') ? '.png' : '.jpg'
      const outputName = `${basename}${ext}`
      const outputPath = path.join(COVER_DIR, outputName)
      writeIfChanged(outputPath, frame.subarray(imageStart))

      return `/music/covers/${outputName}`
    }

    offset += 10 + size
  }

  return null
}

const readLyric = filename => {
  if (!filename || !fs.existsSync(filename)) return ''

  return fs.readFileSync(filename, 'utf8')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => /^\[\d{2}:\d{2}(?:\.\d{1,3})?\]/.test(line))
    .join('\n')
}

const copyLyric = basename => {
  const targetName = `${basename}.lrc`
  const target = path.join(LYRIC_DIR, targetName)
  const source = LYRIC_SOURCE_DIR && path.join(LYRIC_SOURCE_DIR, targetName)
  const importedLyric = readLyric(source)

  if (importedLyric) writeIfChanged(target, `${importedLyric}\n`)
  return importedLyric || readLyric(target) ? `/music/lyrics/${targetName}` : null
}

const main = () => {
  ensureDir(COVER_DIR)
  ensureDir(LYRIC_DIR)

  const songs = fs
    .readdirSync(MUSIC_DIR, { withFileTypes: true })
    .filter(file => file.isFile() && file.name.toLowerCase().endsWith('.mp3'))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
    .map(file => {
      const { artist, name, basename } = splitSongName(file.name)
      const mp3Path = path.join(MUSIC_DIR, file.name)
      const cover = extractCover(mp3Path, basename) || DEFAULT_COVER
      const lrc = copyLyric(basename)

      return {
        name,
        artist,
        url: toUrl(`/music/${file.name}`),
        cover: toUrl(cover),
        ...(lrc ? { lrc: toUrl(lrc) } : {})
      }
    })

  const output = `window.GLOBAL_APLAYER_PLAYLIST = ${JSON.stringify(songs, null, 2)}\n`

  writeIfChanged(PLAYLIST_FILE, output)

  const missingLyrics = songs.filter(song => !song.lrc)
  console.log(`Generated ${songs.length} songs (${songs.length - missingLyrics.length} with lyrics) in ${path.relative(ROOT, PLAYLIST_FILE)}`)
  if (missingLyrics.length) {
    console.warn(`Missing lyrics for ${missingLyrics.length} songs: ${missingLyrics.map(song => song.name).join(', ')}`)
  }
}

if (require.main === module) {
  main()
}
