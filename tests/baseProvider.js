// Run with node tests/baseProvider.js. No network access or credentials required.
const assert = require('node:assert/strict');
const { ethers } = require('ethers');
const { BaseReadProvider } = require('../lib/baseProvider');

const configured = 'https://primary.invalid';
const calls = [];
let failure;
const send = ethers.providers.JsonRpcProvider.prototype.send;
ethers.providers.JsonRpcProvider.prototype.send = async function (method, params) {
  const primary = this.connection.url === configured;
  calls.push([primary ? 'primary' : 'public', method, params]);
  if (primary && failure) throw failure;
  return method === 'eth_chainId' ? '0x2105' : '0x1234';
};

async function test() {
  const params = [{ to: ethers.constants.AddressZero }, 'latest'];
  assert.equal(await new BaseReadProvider(configured).send('eth_call', params), '0x1234');
  assert.deepEqual(calls.splice(0), [['primary', 'eth_call', params]]);

  for (failure of [
    { code: 'SERVER_ERROR', status: 403 },
    { code: 'SERVER_ERROR', status: 429 },
    { code: 'SERVER_ERROR', error: { code: -32005, message: 'rate limit' } },
    { code: 'SERVER_ERROR', error: { code: -32600, message: 'Origin not on allowlist' } },
    { code: 'TIMEOUT' },
    { code: 'NETWORK_ERROR' },
  ]) {
    const provider = new BaseReadProvider(configured);
    assert.equal(await provider.send('eth_call', params), '0x1234');
    assert.equal(await provider.send('eth_getLogs', []), '0x1234');
    assert.deepEqual(calls.splice(0), [
      ['primary', 'eth_call', params],
      ['public', 'eth_call', params],
      ['public', 'eth_getLogs', []],
    ]);
    const saved = failure;
    failure = undefined;
    provider.retryAt = 0;
    await provider.send('eth_blockNumber', []);
    assert.deepEqual(calls.splice(0), [['primary', 'eth_blockNumber', []]]);
    failure = saved;
  }

  const limited = new BaseReadProvider(configured);
  failure = { code: 'SERVER_ERROR', error: { code: -32602, message: 'maximum block range exceeded' } };
  await limited.send('eth_getLogs', []);
  failure = undefined;
  await limited.send('eth_call', params);
  assert.deepEqual(calls.splice(0), [
    ['primary', 'eth_getLogs', []],
    ['public', 'eth_getLogs', []],
    ['primary', 'eth_call', params],
  ]);

  failure = { code: 'SERVER_ERROR', error: { code: 3, message: 'execution reverted' } };
  await assert.rejects(new BaseReadProvider(configured).send('eth_call', params), e => e === failure);
  assert.deepEqual(calls.splice(0), [['primary', 'eth_call', params]]);

  const provider = new BaseReadProvider();
  assert.equal((await provider.getNetwork()).chainId, 8453);
  assert.deepEqual(calls.splice(0), [['public', 'eth_chainId', []]]);
  for (const method of ['eth_sendTransaction', 'eth_sendRawTransaction', 'personal_sign']) {
    await assert.rejects(provider.send(method, []), /read-only/);
  }
  // Only a single explicit block is permitted, always on the public reader.
  const configuredProvider = new BaseReadProvider(configured);
  await configuredProvider.send('eth_getBlockReceipts', ['0x10']);
  assert.deepEqual(calls.splice(0), [['public', 'eth_getBlockReceipts', ['0x10']]]);
  for (const invalid of [['latest'], ['0x10', '0x11'], [], [-1], ['0xzz']]) {
    await assert.rejects(configuredProvider.send('eth_getBlockReceipts', invalid));
  }
  assert.deepEqual(calls, []);
}

test().finally(() => { ethers.providers.JsonRpcProvider.prototype.send = send; });
