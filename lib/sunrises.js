// Base produces five blocks per second after Denim. Fetch a spare hour
// for delayed Sunrises. Keep each inclusive log range below 10,000 blocks.
function sunriseRanges(head, count) {
  const blocksPerHour = 18_000;
  const first = Math.max(0, head - (count + 1) * blocksPerHour + 1);
  const ranges = [];
  for (let fromBlock = first; fromBlock <= head; fromBlock += 9_000) {
    ranges.push({ fromBlock, toBlock: Math.min(head, fromBlock + 8_999) });
  }
  return ranges;
}

// Preserve every WellOracle log. A Well can also emit an initialization
// or checkpoint event during the same Season.
function groupSunrises(logs) {
  const seasons = {};
  for (const { name, args } of logs) {
    const key = args.season.toString();
    if (!seasons[key]) seasons[key] = { WellOracle: [] };
    if (name === 'WellOracle') seasons[key].WellOracle.push(args);
    else seasons[key][name] = args;
  }
  return seasons;
}

module.exports = { sunriseRanges, groupSunrises };
