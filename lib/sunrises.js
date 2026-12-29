const { rateLimited } = require('./baseProvider');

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

async function sunriseEvents(contract, provider, block, season) {
  const abi = contract.interface;
  const address = contract.address;
  const names = ['Sunrise', 'WellOracle', 'TemperatureChange', 'Soil'];
  const signatures = names.map(name => abi.getEventTopic(name));
  const topic = '0x' + season.toString(16).padStart(64, '0');

  function decode(logs) {
    if (!Array.isArray(logs)) return;
    const events = [];
    for (const log of logs) {
      if (!log || log.removed || Number(log.blockNumber) !== block ||
          log.address?.toLowerCase() !== address.toLowerCase() ||
          !signatures.includes(log.topics?.[0]) || log.topics[1] !== topic ||
          !/^0x[0-9a-f]{64}$/i.test(log.transactionHash)) continue;
      const logIndex = Number(log.logIndex);
      if (log.logIndex == null || !Number.isSafeInteger(logIndex) || logIndex < 0) continue;
      events.push({ ...abi.parseLog(log), transactionHash: log.transactionHash, logIndex });
    }
    return groupSunrises(events)[season];
  }

  // A node may reject topic arrays or return no matches. Keep both
  // attempts scoped to one contract and block. decode verifies the Season.
  const filter = { address, fromBlock: block, toBlock: block };
  for (const query of [{ ...filter, topics: [signatures, topic] }, filter]) {
    try {
      const result = decode(await provider.getLogs(query));
      if (result) return result;
    } catch (error) {
      // Skip a second log query if we already exhausted the quota.
      if (rateLimited(error)) break;
    }
  }

  const receipts = await provider.send('eth_getBlockReceipts', ['0x' + block.toString(16)]);
  if (!Array.isArray(receipts)) return;
  return decode(receipts.flatMap(receipt => {
    if (Number(receipt?.blockNumber) !== block || Number(receipt.status) !== 1 ||
        !Array.isArray(receipt.logs)) return [];
    return receipt.logs.filter(log => log?.transactionHash === receipt.transactionHash);
  }));
}

// time() records the exact Sunrise block. Reading state just before that
// block finds the previous Sunrise without scanning hours of Base logs.
async function recentSunrises(contract, provider, count, onSeason) {
  let blockTag = 'latest';
  for (let i = 0; i < count; i++) {
    const { current, sunriseBlock } = await contract.time({ blockTag });
    const block = Number(sunriseBlock);
    if (block === 0) break;
    if (!Number.isSafeInteger(block) || block < 0 || !Number.isInteger(current) ||
        (blockTag !== 'latest' && block > blockTag)) throw new Error('Invalid Sunrise state');
    // Keep the verified Season and block even if the node cannot return its logs.
    const events = await sunriseEvents(contract, provider, block, current).catch(() => undefined);
    if (onSeason(current, { block, events }) === false) break;
    blockTag = block - 1;
  }
}

module.exports = { recentSunrises, groupSunrises };
