const { utils } = require('ethers');

function formatAutoConvert(state, raw) {
  const season = (value) => value === 0 && !raw ? '—' : String(value);
  return {
    'Configured': String(state.configured),
    'Admin enabled': String(state.active),
    'Admin paused': String(state.paused),
    'Cycle ID': String(state.autoConvertCycleId),
    'Config version': String(state.configVersion),
    'Activation Season': season(state.activationSeason),
    'Last observation Season used': season(state.lastUsedObservationSeason),
    'PDV converted this cycle': raw
      ? state.totalBdvConverted.toString()
      : utils.formatUnits(state.totalBdvConverted, 6).replace(/\.0$/, ''),
  };
}

module.exports = { formatAutoConvert };
