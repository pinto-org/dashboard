// Run with node tests/sunrises.js
const assert = require('node:assert/strict');
const { groupSunrises, recentSunrises } = require('../lib/sunrises');
const abi = require('../contracts/abi/Beanstalk.json');

const readings = [
  { name: 'WellOracle', args: { season: 10, well: 'cbETH', deltaB: '-1500001' } },
  { name: 'Soil', args: { season: 10, soil: '4' } },
  { name: 'WellOracle', args: { season: 10, well: 'USDC', deltaB: '1000000' } },
  { name: 'WellOracle', args: { season: 10, well: 'USDC', deltaB: '0' } },
  { name: 'TemperatureChange', args: { season: 11, absChange: -500000 } },
  { name: 'Sunrise', args: { season: 10 } },
  { name: 'Sunrise', args: { season: 11 } },
].map((log, logIndex) => ({ ...log, transactionHash: 'tx' + log.args.season, logIndex }));
const grouped = groupSunrises([
  { ...readings[0], transactionHash: 'other checkpoint' },
  ...readings,
  readings[0], // A repeated copy of the same log is not a second observation.
  { ...readings[3], transactionHash: 'other initialization' },
  { ...readings[0], transactionHash: 'tx11' }, // Matches the wrong Season.
  { ...readings[1], args: { season: 12, soil: '1' }, transactionHash: 'tx12' },
]);
assert.deepEqual(Object.keys(grouped), ['10', '11']);
assert.deepEqual(grouped[10].WellOracle.map(event => event.deltaB), ['-1500001', '1000000', '0']);
assert.equal(grouped[10].Soil.soil, '4');
assert.equal(grouped[11].TemperatureChange.absChange, -500000);
assert.deepEqual(grouped[11].WellOracle, []);
assert.deepEqual(groupSunrises([]), {});

async function testHistory() {
  const reads = [];
  const rows = [];
  const contract = {
    address: 'Pinto',
    interface: { getEventTopic: name => name, parseLog: log => log },
    async time({ blockTag }) {
      reads.push(blockTag);
      if (blockTag === 'latest') return { current: 11, sunriseBlock: 75_000_000 };
      if (blockTag === 74_999_999) return { current: 10, sunriseBlock: 74_978_231 };
      throw new Error('Older state unavailable');
    },
  };
  function logsFor(block) {
    const season = block === 75_000_000 ? 11 : 10;
    return readings.filter(log => log.args.season === season).map(log => ({
      ...log,
      address: 'Pinto',
      blockNumber: block,
      transactionHash: '0x' + 'ab'.repeat(32),
      topics: [log.name, '0x' + season.toString(16).padStart(64, '0')],
    }));
  }
  const provider = {
    async getLogs({ address, fromBlock, toBlock, topics }) {
      assert.equal(address, 'Pinto');
      assert.equal(fromBlock, toBlock);
      const logs = logsFor(fromBlock);
      assert.equal(topics[1], logs[0].topics[1]);
      assert.ok(topics[0].includes('Sunrise'));
      reads.push(fromBlock);
      return logs.concat({ topics: ['Other'] });
    },
  };
  await assert.rejects(
    recentSunrises(contract, provider, 5, (season, events) => rows.push([season, events])),
    /Older state unavailable/
  );
  assert.deepEqual(reads, ['latest', 75_000_000, 74_999_999, 74_978_231, 74_978_230]);
  assert.deepEqual(rows, [
    [11, { block: 75_000_000, events: grouped[11] }],
    [10, { block: 74_978_231, events: grouped[10] }],
  ]);
  reads.length = 0;
  await recentSunrises(contract, provider, 1, () => true);
  assert.deepEqual(reads, ['latest', 75_000_000]);
  reads.length = 0;
  await recentSunrises(contract, provider, 5, () => false);
  assert.deepEqual(reads, ['latest', 75_000_000]);

  const block = 75_000_000;
  const logs = logsFor(block);
  const receipt = {
    blockNumber: '0x' + block.toString(16),
    transactionHash: logs[0].transactionHash, status: '0x1',
    logs: logs.map(log => ({ ...log, logIndex: '0x' + log.logIndex.toString(16) })),
  };
  const requests = [];
  const backup = {
    async send(method, params) {
      requests.push([method, params]);
      return [null, { ...receipt, status: '0x0' }, receipt];
    },
  };
  async function firstRow(provider) {
    let row;
    await recentSunrises(contract, provider, 1, (_, result) => { row = result; });
    return row;
  }
  for (const getLogs of [async () => { throw new Error('Unavailable'); }, async () => [logs[0]]]) {
    assert.deepEqual(await firstRow({ ...backup, getLogs }), rows[0][1]);
    assert.deepEqual(requests.splice(0), [['eth_getBlockReceipts', [receipt.blockNumber]]]);
  }
  let refused = 0;
  const throttled = { ...backup, getLogs: async () => { refused++; throw { status: 429 }; } };
  assert.deepEqual(await firstRow(throttled), rows[0][1]);
  assert.equal(refused, 1);
  assert.deepEqual(requests.splice(0), [['eth_getBlockReceipts', [receipt.blockNumber]]]);

  for (const invalid of [
    null, {}, [], [{ ...receipt, blockNumber: 100 }], [{ ...receipt, status: '0x0' }],
    [{ ...receipt, transactionHash: 'wrong' }], [{ ...receipt, logs: null }],
    [{ ...receipt, logs: logs.map(log => ({ ...log, address: 'Other' })) }],
    [{ ...receipt, logs: logs.map(log => ({ ...log, removed: true })) }],
  ]) {
    const row = await firstRow({ getLogs: async () => [], send: async () => invalid });
    assert.deepEqual(row, { block, events: undefined });
  }
}

testHistory();

for (const name of ['Sunrise', 'WellOracle', 'TemperatureChange', 'Soil']) {
  const event = abi.find(item => item.type === 'event' && item.name === name);
  assert.equal(event.inputs[0].name, 'season');
  assert.equal(event.inputs[0].indexed, true);
}
assert.equal(abi.find(item => item.name === 'TemperatureChange').inputs[2].type, 'int32');
assert.equal(abi.find(item => item.name === 'rain').outputs[0].components[2].name, 'floodHarvestablePods');
