import { Provider, setMulticallAddress } from 'ethers-multicall';
import { ethers } from 'ethers';
import { MULTICALL } from './constants';
import { BASE, BaseReadProvider } from './baseProvider';

export const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID || BASE.chainId);
const rpc = process.env.NEXT_PUBLIC_RPC_URL;

// A local fork or another explicitly selected network must stay isolated.
export const provider = chainId === BASE.chainId
  ? new BaseReadProvider(rpc)
  : new ethers.providers.JsonRpcProvider(rpc, { name: 'Unknown', chainId });

setMulticallAddress(chainId, MULTICALL);
export const ethcallProvider = new Provider(provider, chainId);
