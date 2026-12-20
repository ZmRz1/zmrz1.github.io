const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const yaml = require('js-yaml')

const ROOT = path.resolve(__dirname, '..')
const BARE_REMOTE = /^git@([^:]+):([^/]+)\/(.+?)(?:\.git)?$/

function runGit(arguments_, cwd = ROOT) {
  const result = spawnSync('git', arguments_, {
    cwd,
    encoding: 'utf8',
    env: process.env,
    stdio: 'inherit',
    windowsHide: true
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error('Git command failed with exit code ' + result.status)
  }
}

function repositoryPath(repo, owner, name) {
  const match = BARE_REMOTE.exec(repo)
  if (match && match[1].toLowerCase() === 'github.com') {
    if (match[2].toLowerCase() !== owner.toLowerCase() || match[3].toLowerCase() !== name.toLowerCase()) {
      throw new Error('The configured Git remote does not match the verified source repository')
    }
    return 'https://github.com/' + owner + '/' + name + '.git'
  }

  const url = new URL(repo)
  if (url.hostname.toLowerCase() !== 'github.com') {
    throw new Error('This deploy script only publishes to the configured GitHub repository')
  }
  const repository = url.pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '')
  if (repository.toLowerCase() !== (owner + '/' + name).toLowerCase()) {
    throw new Error('The configured Git remote does not match the verified source repository')
  }
  return repo
}

function assertWithin(parent, target) {
  const relative = path.relative(parent, target)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Refusing to modify a path outside the temporary publish directory')
  }
}

function main() {
  const config = yaml.load(fs.readFileSync(path.join(ROOT, '_config.yml'), 'utf8'))
  if (!config.deploy || config.deploy.type !== 'git' || !config.deploy.repo || !config.deploy.branch) {
    throw new Error('A GitHub repository and deployment branch must be set in _config.yml')
  }

  const remote = repositoryPath(config.deploy.repo, 'ZmRz1', 'zmrz1.github.io')
  const sourceBranch = 'source'
  const deployBranch = config.deploy.branch
  const gitDirectory = path.join(ROOT, '.git')
  if (!fs.existsSync(path.join(gitDirectory, 'HEAD'))) {
    throw new Error('Initialize the blog source repository and create its first commit before publishing')
  }
  const branch = spawnSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim()
  if (branch !== 'source') throw new Error('Select the source branch before publishing the blog')
  const status = spawnSync('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: ROOT })
  if (status.status !== 0) throw new Error('Could not verify the source repository status before publishing')
  if (status.stdout.length) throw new Error('Commit all source changes before publishing the source branch')

  const siteName = spawnSync('git', ['config', 'user.name'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim()
  const siteEmail = spawnSync('git', ['config', 'user.email'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim()
  if (!siteName || !siteEmail) {
    throw new Error('Set a Git author name and email before publishing the source branch')
  }

  const publishRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-site-publish-'))
  const publishDirectory = path.join(publishRoot, 'site')
  const checkedRoot = fs.realpathSync(publishRoot)
  let sourcePublished = false

  try {
    runGit(['push', remote, 'HEAD:refs/heads/' + sourceBranch])
    sourcePublished = true

    runGit(['clone', '--depth=1', '--single-branch', '--branch', deployBranch, remote, publishDirectory])
    runGit(['config', 'user.name', siteName], publishDirectory)
    runGit(['config', 'user.email', siteEmail], publishDirectory)

    const publicDirectory = path.join(ROOT, config.public_dir || 'public')
    assertWithin(ROOT, publicDirectory)
    if (!fs.statSync(publicDirectory).isDirectory()) {
      throw new Error('Build the website and pass the site check before publishing')
    }

    for (const name of fs.readdirSync(publishDirectory)) {
      if (name === '.git') continue
      const target = path.resolve(publishDirectory, name)
      assertWithin(publishDirectory, target)
      fs.rmSync(target, { recursive: true, force: true })
    }
    fs.cpSync(publicDirectory, publishDirectory, { recursive: true, force: true })

    runGit(['add', '--all'], publishDirectory)
    // Generated templates and quoted terminal output can contain trailing spaces.
    runGit(['-c', 'core.whitespace=-blank-at-eol', 'diff', '--cached', '--check'], publishDirectory)
    const change = spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: publishDirectory })
    if (change.status === 0) {
      console.log('GitHub Pages already matches the checked build.')
      return
    }
    if (change.status !== 1) throw new Error('Could not verify the GitHub Pages changes')

    runGit(['commit', '-m', 'fix(deploy): publish validated optimized pages'], publishDirectory)
    runGit(['push', 'origin', 'HEAD:refs/heads/' + deployBranch], publishDirectory)
    console.log('Published the checked website and source branch to GitHub.')
  } catch (error) {
    if (sourcePublished) {
      error.message += ' The source branch was published. Retry the deployment after resolving the reported GitHub access or update issue.'
    }
    throw error
  } finally {
    assertWithin(checkedRoot, publishDirectory)
    fs.rmSync(checkedRoot, { recursive: true, force: true })
  }
}

if (require.main === module) {
  try {
    main()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

module.exports = { repositoryPath }
