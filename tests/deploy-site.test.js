const assert = require('node:assert/strict')
const test = require('node:test')
const { repositoryPath } = require('../scripts/deploy-site')

test('test_deploy_ssh_remote_uses_verified_https_repository', () => {
  assert.equal(
    repositoryPath('git@github.com:ZmRz1/zmrz1.github.io.git', 'ZmRz1', 'zmrz1.github.io'),
    'https://github.com/ZmRz1/zmrz1.github.io.git'
  )
})

test('test_deploy_https_remote_preserves_repository', () => {
  const remote = 'https://github.com/ZmRz1/zmrz1.github.io.git'
  assert.equal(repositoryPath(remote, 'ZmRz1', 'zmrz1.github.io'), remote)
})

test('test_deploy_repository_mismatch_is_rejected', () => {
  assert.throws(
    () => repositoryPath('https://github.com/elsewhere/site.git', 'ZmRz1', 'zmrz1.github.io'),
    /does not match/
  )
})

test('test_deploy_non_github_host_is_rejected', () => {
  assert.throws(
    () => repositoryPath('https://example.org/site.git', 'ZmRz1', 'zmrz1.github.io'),
    /only publishes to/
  )
})
