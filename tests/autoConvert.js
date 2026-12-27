const assert = require('node:assert/strict');
const { BigNumber, utils } = require('ethers');
const abi = new utils.Interface(require('../contracts/abi/Beanstalk.json'));

// getAutoConvertState() replayed against the Pinto Diamond at Base block 74,471,745.
const result = '0x' + [
  '0000000000000000000000000000000000000000000000000000000000000020',
  '0000000000000000000000000000000000000000000000000000000000000001',
  '0000000000000000000000000000000000000000000000000000000000000001',
  '0000000000000000000000000000000000000000000000000000000000000000',
  '0000000000000000000000000000000000000000000000000000000000000001',
  '0000000000000000000000000000000000000000000000000000000000000001',
  '000000000000000000000000000000000000000000000000000000000000469c',
  '0000000000000000000000000000000000000000000000000000000000004794',
  '00000000000000000000000000000000000000000000000000000031b10a04b0',
  '0000000000000000000000000000000000000000000000000000000000000120',
  '0000000000000000000000000000000000000000000000000000000000000003',
  '0000000000000000000000003e111115a82df6190e36adf0d552880663a4dbf1',
  '0000000000000000000000003e11226fe3d85142b734abce6e58918d5828d1b4',
  '0000000000000000000000003e1133ac082716ddc3114bbefeed8b1731ea9cb1',
].join('');
assert.equal(abi.encodeFunctionData('getAutoConvertState'), '0x0116e9b1');
const [state] = abi.decodeFunctionResult('getAutoConvertState', result);
assert.equal(state.wells.length, 3);
assert.equal(state.wells[0].toLowerCase(), '0x3e111115a82df6190e36adf0d552880663a4dbf1');

const { formatAutoConvert } = require('../lib/autoConvert');
assert.deepEqual(formatAutoConvert(state, false), {
  'Configured': 'true',
  'Admin enabled': 'true',
  'Admin paused': 'false',
  'Cycle ID': '1',
  'Config version': '1',
  'Activation Season': '18076',
  'Last observation Season used': '18324',
  'PDV converted this cycle': '213423.621296',
});
assert.equal(formatAutoConvert(state, true)['PDV converted this cycle'], '213423621296');

const pending = {
  ...state,
  active: false,
  paused: true,
  activationSeason: 0,
  lastUsedObservationSeason: 0,
  totalBdvConverted: BigNumber.from(0),
};
const shown = formatAutoConvert(pending, false);
assert.equal(shown['Admin enabled'], 'false');
assert.equal(shown['Admin paused'], 'true');
assert.equal(shown['Activation Season'], '—');
assert.equal(shown['Last observation Season used'], '—');
assert.equal(shown['PDV converted this cycle'], '0');
assert.equal(formatAutoConvert(pending, true)['Activation Season'], '0');
const large = { ...state, totalBdvConverted: BigNumber.from('9007199254740993000001') };
assert.equal(formatAutoConvert(large, false)['PDV converted this cycle'], '9007199254740993.000001');
