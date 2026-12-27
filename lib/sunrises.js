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

// Oracle initialization and checkpoint events can share a Season with a
// Sunrise. Only include logs from the transaction that emitted that Sunrise.
function groupSunrises(logs) {
  const seasons = {};
  const transactions = new Map();
  for (const { name, args, transactionHash } of logs) {
    if (name !== 'Sunrise' || !transactionHash) continue;
    const key = args.season.toString();
    transactions.set(key, transactionHash);
    seasons[key] = { WellOracle: [] };
  }
  const seen = new Set();
  for (const { name, args, transactionHash, logIndex } of logs) {
    const key = args.season.toString();
    if (name === 'Sunrise' || !transactionHash || transactions.get(key) !== transactionHash) continue;
    const id = transactionHash + ':' + logIndex;
    if (seen.has(id)) continue;
    seen.add(id);
    if (name === 'WellOracle') seasons[key].WellOracle.push(args);
    else seasons[key][name] = args;
  }
  return seasons;
}

module.exports = { sunriseRanges, groupSunrises };
