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

// time() records the exact Sunrise block. Reading state just before that
// block finds the previous Sunrise without scanning hours of Base logs.
async function recentSunrises(contract, provider, count, onSeason) {
  const abi = contract.interface;
  const names = ['Sunrise', 'WellOracle', 'TemperatureChange', 'Soil'];
  const signatures = new Set(names.map(name => abi.getEventTopic(name)));
  let blockTag = 'latest';
  for (let i = 0; i < count; i++) {
    const { current, sunriseBlock } = await contract.time({ blockTag });
    const block = Number(sunriseBlock);
    if (!block) break;
    if (blockTag !== 'latest' && block > blockTag) throw new Error('Invalid Sunrise block');
    const logs = await provider.getLogs({ address: contract.address, fromBlock: block, toBlock: block });
    const events = groupSunrises(logs.filter(log => signatures.has(log.topics[0])).map(log => ({
      ...abi.parseLog(log),
      transactionHash: log.transactionHash,
      logIndex: log.logIndex,
    })))[current];
    if (!events) throw new Error('Missing Sunrise event');
    if (onSeason(current, events) === false) break;
    blockTag = block - 1;
  }
}

module.exports = { recentSunrises, groupSunrises };
