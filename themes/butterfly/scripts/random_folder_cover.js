'use strict'
const { createHash } = require('node:crypto')
const fs = require('fs')
const path = require('path')

hexo.extend.filter.register('before_post_render', function (data) {
  // Keep each post's automatically selected cover consistent across builds.
  if (!data.cover && data.cover !== false) {
    data.cover = getCoverForPost(data)
  }
  return data
}, 0)

function getCoverForPost(data) {
  // 封面文件夹，建议放到 source/images/covers 目录
  const coverDir = path.join(hexo.source_dir, 'images/covers')
  const files = fs.readdirSync(coverDir)
    .filter(file => /\.(png|jpe?g|gif|webp)$/i.test(file))
    .sort()

  if (files.length === 0) return ''

  const postSource = data.source || data.slug || data.title || ''
  const postKey = path.relative(
    hexo.source_dir,
    path.resolve(hexo.source_dir, String(postSource))
  ).split(path.sep).join('/')
  let pick = files[0]
  let highestScore = ''

  for (const file of files) {
    const score = createHash('sha256')
      .update(postKey)
      .update('\0')
      .update(file)
      .digest('hex')

    if (score > highestScore) {
      pick = file
      highestScore = score
    }
  }

  // 返回相对路径，Hexo 会处理到 public/
  return '/images/covers/' + pick
}
