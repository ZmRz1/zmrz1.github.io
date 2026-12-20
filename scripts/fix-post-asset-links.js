'use strict';

const path = require('path');

const normalizePath = value => value.replace(/\\/g, '/');
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function isMarkdownPost(data) {
  return path.extname(data.source || '').toLowerCase() === '.md';
}

function getPostName(source) {
  const normalized = normalizePath(source);
  return path.posix.basename(normalized, path.posix.extname(normalized));
}

function rewriteMarkdownImage(content, postName) {
  const escapedPostName = escapeRegex(postName);
  const escapedEncodedPostName = escapeRegex(encodeURIComponent(postName));
  const imagePattern = new RegExp(
    `!\\[([^\\]]*)\\]\\(<?(?:\\.\\/)?(?:${escapedPostName}|${escapedEncodedPostName})\\/([^\\r\\n>]+?)>?\\)`,
    'g'
  );

  return content.replace(imagePattern, (_, altText, assetPath) => {
    return `{% asset_img ${assetPath.trim()} ${altText} %}`;
  });
}

hexo.extend.filter.register('before_post_render', data => {
  if (!isMarkdownPost(data)) return data;

  const postName = getPostName(data.source);
  data.content = rewriteMarkdownImage(data.content, postName);

  return data;
}, 5);
