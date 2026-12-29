// Use the real Base dashboard provider and ABI with in-memory JSON-RPC replies.
// Run with node tests/sunriseHistory.js. No remote calls or credentials.
const assert = require('node:assert/strict');
const { ethers } = require('ethers');
const { BaseReadProvider } = require('../lib/baseProvider');
const { recentSunrises } = require('../lib/sunrises');

const primary = 'https://configured.invalid';
const address = '0xD1A0D188E861ed9d15773a2F3574a2e94134bA8f';
const abi = new ethers.utils.Interface(require('../contracts/abi/Beanstalk.json'));
const original = ethers.providers.JsonRpcProvider.prototype.send;
const head = 76001000;
const first = 18438;
const hex = ethers.utils.hexValue;
const calls = [];
let rpc;
ethers.providers.JsonRpcProvider.prototype.send = async function (method, params) {
  const host = this.connection.url === primary ? 'primary' : 'public';
  if (method === 'eth_chainId') return '0x2105';
  calls.push([host, method, params]);
  return rpc(host, method, params);
};

function failure(message, code = -32000) {
  return Object.assign(new Error(message), { code: 'SERVER_ERROR', error: { code, message } });
}

function state(blockTag) {
  const i = blockTag === 'latest' ? 0 : 1 + (head - 1 - Number(blockTag)) / 16000;
  assert(Number.isInteger(i) && i >= 0 && i < 5);
  return abi.encodeFunctionResult('time', [[first - i, 18100, 18111, 18100, false, head - i * 16000,
    false, 100, 3600, 1000, 12345, Array(8).fill(ethers.constants.HashZero)]]);
}

function logs(filter) {
  const block = Number(filter.fromBlock);
  assert.equal(filter.toBlock, filter.fromBlock);
  assert.equal(filter.address, address.toLowerCase());
  const season = first - (head - block) / 16000;
  const log = (name, values, index, tx = 'sunrise') => ({
    ...abi.encodeEventLog(abi.getEvent(name), values), address, blockNumber: hex(block),
    transactionHash: ethers.utils.id(tx), blockHash: ethers.constants.HashZero,
    logIndex: hex(index), transactionIndex: '0x0', removed: false,
  });
  return [
    log('Sunrise', [season], 0),
    log('WellOracle', [season, address, -100, '0x'], 1),
    log('WellOracle', [season, address, 500, '0x'], 2, 'checkpoint'),
    log('WellOracle', [season - 1, address, 600, '0x'], 3),
    log('Soil', [season, 4000000], 4),
    { ...log('Soil', [season, 6000000], 5), removed: true },
  ];
}

async function run() {
  // Single-block topic arrays fail on the RPC, bulk receipts are disabled,
  // and the configured node has pruned the prior block's state.
  rpc = (host, method, params) => {
    if (method === 'eth_call') {
      assert.equal(params[0].data, abi.encodeFunctionData('time', []));
      if (host === 'primary' && params[1] !== 'latest') throw failure('missing trie node');
      return state(params[1]);
    }
    if (method === 'eth_getLogs') {
      if (params[0].topics?.length) throw failure('topic arrays unsupported');
      return logs(params[0]);
    }
    if (method === 'eth_getBlockReceipts') throw failure('Method not supported', -32601);
    throw new Error('Unexpected method ' + method);
  };
  const provider = new BaseReadProvider(primary);
  const contract = new ethers.Contract(address, abi, provider);
  const rows = [];
  await recentSunrises(contract, provider, 5, (season, row) => rows.push({ season, ...row }));
  assert.equal(rows.length, 5);
  rows.forEach(({ season, block, events }, i) => {
    assert.equal(season, first - i);
    assert.equal(block, head - i * 16000);
    assert.equal(events.WellOracle.length, 1);
    assert.equal(events.WellOracle[0].deltaB.toString(), '-100');
    assert.equal(events.Soil.soil.toString(), '4000000');
  });
  assert.equal(calls.filter(([host, method]) => host === 'public' && method === 'eth_call').length, 4);
  assert.equal(provider.retryAt, 0);
  console.log('PASS five complete Sunrise rows with pruned history and unsupported receipt and topic APIs');

  for (const message of ['historical state is not available', 'state at block 0xa is pruned', 'header not found']) {
    calls.length = 0;
    rpc = host => {
      if (host === 'primary') throw failure(message);
      return '0x1234';
    };
    assert.equal(await provider.send('eth_call', [{ to: address }, '0x10']), '0x1234');
    assert.deepEqual(calls.map(([host]) => host), ['primary', 'public']);
  }
  for (const [tag, error] of [
    ['latest', failure('missing trie node')],
    ['0x10', failure('execution reverted: missing trie node')],
    ['0x10', failure('missing trie node', -32602)],
    ['0x10', failure('execution reverted: rate limit', 3)],
  ]) {
    calls.length = 0;
    rpc = () => { throw error; };
    await assert.rejects(provider.send('eth_call', [{ to: address }, tag]), e => e === error);
    assert.deepEqual(calls.map(([host]) => host), ['primary']);
  }
  console.log('PASS historical fallback preserves errors on latest, invalid requests and reverts');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => { ethers.providers.JsonRpcProvider.prototype.send = original; });
