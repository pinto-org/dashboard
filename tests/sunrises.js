// Run with node tests/sunrises.js
const assert = require('node:assert/strict');
const { groupSunrises, sunriseRanges } = require('../lib/sunrises');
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

const ranges = sunriseRanges(75_000_000, 5);
assert.equal(ranges[0].fromBlock, 75_000_000 - 108_000 + 1);
assert.equal(ranges[ranges.length - 1].toBlock, 75_000_000);
ranges.forEach(({ fromBlock, toBlock }, i) => {
  assert.ok(toBlock >= fromBlock && toBlock - fromBlock < 9_000);
  if (i) assert.equal(fromBlock, ranges[i - 1].toBlock + 1);
});
assert.deepEqual(sunriseRanges(10, 5), [{ fromBlock: 0, toBlock: 10 }]);

for (const name of ['Sunrise', 'WellOracle', 'TemperatureChange', 'Soil']) {
  const event = abi.find(item => item.type === 'event' && item.name === name);
  assert.equal(event.inputs[0].name, 'season');
  assert.equal(event.inputs[0].indexed, true);
}
assert.equal(abi.find(item => item.name === 'TemperatureChange').inputs[2].type, 'int32');
assert.equal(abi.find(item => item.name === 'rain').outputs[0].components[2].name, 'floodHarvestablePods');
