Put your audio files in this folder, for example:

- `source/music/song-01.mp3`
- `source/music/song-02.flac`

The build command generates the playlist and imports available lyrics from
source/music/lyrics or the directory named by LYRIC_SOURCE_DIR.

You can also maintain the playlist manually when you do not want the build to
regenerate the track list. Use this format:

```js
window.GLOBAL_APLAYER_PLAYLIST = [
  {
    name: 'Song 01',
    artist: 'Artist 01',
    url: '/music/song-01.mp3',
    cover: '/images/123.jpg',
    lrc: '/music/lyrics/song-01.lrc'
  },
  {
    name: 'Song 02',
    artist: 'Artist 02',
    url: '/music/song-02.flac',
    cover: '/images/123.jpg'
  }
]
```
