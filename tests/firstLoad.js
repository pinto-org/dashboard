// Run with node tests/firstLoad.js. No network access or credentials required.
const assert = require('node:assert/strict');
const { ethers } = require('ethers');
const { BaseReadProvider } = require('../lib/baseProvider');

// A node like mainnet.base.org, which refuses more than 25 requests per second.
const LIMIT = 25;
const refused = Object.assign(new Error('bad response'), { code: 'SERVER_ERROR', status: 429 });
const sent = [];
let second, used, fail;
const send = ethers.providers.JsonRpcProvider.prototype.send;
ethers.providers.JsonRpcProvider.prototype.send = async function (method) {
  sent.push(method);
  if (fail) {
    const error = fail;
    if (error.once) fail = undefined;
    throw error;
  }
  const now = Math.floor(Date.now() / 1000);
  if (now !== second) [second, used] = [now, 0];
  if (++used > LIMIT) throw refused;
  return method === 'eth_chainId' ? '0x2105' : '0x1234';
};
const count = method => sent.filter(name => name === method).length;
const read = provider => provider.call({ to: ethers.constants.AddressZero, data: '0x' });

async function test() {
  // All modules read at the same time when the page opens. Every value arrives,
  // although the node refuses part of the first burst.
  const provider = new BaseReadProvider();
  const values = await Promise.allSettled(Array.from({ length: 40 }, () => read(provider)));
  assert.equal(values.filter(({ value }) => value === '0x1234').length, 40);
  assert.ok(count('eth_call') > 40, 'the burst must exceed the limit');

  // The chain is checked once, not before every call.
  await read(provider);
  assert.equal(count('eth_chainId'), 1);

  // A failed chain check is not remembered.
  const recovering = new BaseReadProvider();
  fail = Object.assign(new Error('timeout'), { code: 'TIMEOUT' });
  await assert.rejects(read(recovering), { code: 'NETWORK_ERROR' });
  fail = undefined;
  await new Promise(resolve => setTimeout(resolve, 10)); // Ethers' own cache lasts one event loop.
  assert.equal(await read(recovering), '0x1234');

  // Some nodes report a quota in a JSON-RPC error with HTTP 200.
  sent.length = 0;
  fail = { once: true, code: 'SERVER_ERROR', error: { code: -32005, message: 'rate limit exceeded' } };
  assert.equal(await read(recovering), '0x1234');
  assert.deepEqual(sent, ['eth_call', 'eth_call']);

  // A contract revert is an answer. It is not read again.
  sent.length = 0;
  fail = Object.assign(new Error('revert'), { code: 'SERVER_ERROR', error: { code: 3, message: 'execution reverted: rate limit' } });
  await assert.rejects(read(recovering), { code: 'CALL_EXCEPTION' });
  assert.deepEqual(sent, ['eth_call']);

  // A node that keeps refusing ends in an error, not in endless requests.
  sent.length = 0;
  fail = refused;
  await assert.rejects(read(recovering), { code: 'CALL_EXCEPTION' });
  assert.equal(count('eth_call'), 5);

  // Sunrises have another source for logs, so a refused search returns at once.
  sent.length = 0;
  await assert.rejects(recovering.send('eth_getLogs', [{}]), { status: 429 });
  assert.deepEqual(sent, ['eth_getLogs']);
}

test().finally(() => { ethers.providers.JsonRpcProvider.prototype.send = send; });
