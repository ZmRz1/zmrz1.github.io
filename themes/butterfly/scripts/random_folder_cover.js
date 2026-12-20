'use strict'
const fs = require('fs')
const path = require('path')

hexo.extend.filter.register('before_post_render', function (data) {
  // 如果文章没设置 cover，就随机分配
  if (!data.cover) {
    data.cover = getRandomCover()
  }
  return data
}, 0)

function getRandomCover() {
  // 封面文件夹，建议放到 source/images/covers 目录
  const coverDir = path.join(hexo.source_dir, 'images/covers')
  const files = fs.readdirSync(coverDir).filter(file =>
    /\.(png|jpe?g|gif|webp)$/i.test(file)
  )

  if (files.length === 0) return ''

  const pick = files[Math.floor(Math.random() * files.length)]
  // 返回相对路径，Hexo 会处理到 public/
  return '/images/covers/' + pick
}
