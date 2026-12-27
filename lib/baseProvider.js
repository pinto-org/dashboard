const { ethers } = require('ethers');

// The same public Base fallback used by the Pinto interface.
const PUBLIC_RPC = 'https://mainnet.base.org';
const BASE = { name: 'base', chainId: 8453 };
const READS = new Set([
  'eth_chainId', 'net_version', 'eth_blockNumber', 'eth_call',
  'eth_getCode', 'eth_getLogs', 'eth_getStorageAt', 'eth_getBlockReceipts',
]);

function unavailable(error) {
  if (error.code === 'TIMEOUT' || error.code === 'NETWORK_ERROR') return true;
  if (error.code !== 'SERVER_ERROR') return false;
  // Ethers wraps JSON-RPC errors as SERVER_ERROR too. Preserve contract
  // reverts and invalid requests instead of retrying them against another node.
  const rpc = error.error;
  if (!rpc || typeof rpc.code !== 'number') return true;
  return [401, 403, 429, -32005].includes(rpc.code) ||
    /rate limit|too many requests|exceeded.*quota|unauthorized|invalid api key|origin.*(allowlist|not allowed)/i.test(rpc.message);
}

class BaseReadProvider extends ethers.providers.JsonRpcProvider {
  constructor(url) {
    super({ url: PUBLIC_RPC, timeout: 12000, throttleLimit: 2 }, BASE);
    this.primary = url && url !== PUBLIC_RPC
      ? new ethers.providers.JsonRpcProvider({ url, timeout: 4000, throttleLimit: 1 }, BASE)
      : null;
    this.retryAt = 0;
  }

  async send(method, params) {
    if (!READS.has(method)) throw new Error('Base dashboard provider is read-only');
    if (method === 'eth_getBlockReceipts') {
      // Only the public reader and one explicit Sunrise block.
      if (!Array.isArray(params) || params.length !== 1 || typeof params[0] !== 'string' ||
          !/^0x[0-9a-f]+$/.test(params[0])) throw new Error('Expected one block');
      return super.send(method, params);
    }
    if (this.primary && Date.now() >= this.retryAt) {
      try {
        return await this.primary.send(method, params);
      } catch (error) {
        // A log-range limit on one service need not move ordinary calls.
        if (method === 'eth_getLogs' && /block range|range of blocks/i.test(error.error?.message)) {
          return super.send(method, params);
        }
        if (!unavailable(error)) throw error;
        // Avoid repeatedly contacting an unavailable host during one page load.
        this.retryAt = Date.now() + 30000;
      }
    }
    return super.send(method, params);
  }
}

module.exports = { BaseReadProvider, BASE };
