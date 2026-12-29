import { ethers } from "ethers";
import { NextPage } from "next"
import { useEffect, useState } from "react";
import Page from "../components/layout/Page"
import omit from 'lodash/omit'
import Module from "../components/Module"
import { Beanstalk__factory } from "../generated";
import { TypedEvent } from '../generated/common';
import contracts from "../lib/contracts"
import { listen } from "../lib/events"
import { parseArgs } from "../lib/utils";
import { chainId } from "../lib/provider";

const wsUrl = process.env.NEXT_PUBLIC_RPC_WS_URL?.trim();

const activateListeners = (
  url: string,
  handler: (event: TypedEvent<any>) => void,
  onClose: () => void,
) => {
  const wsProvider = new ethers.providers.WebSocketProvider(url, { name: 'Unknown', chainId })
  const _beanstalk = Beanstalk__factory.connect(contracts.beanstalk.address, wsProvider)
  // The type check rejects names that are missing from the ABI.
  const filters : (keyof typeof _beanstalk.filters)[] = [
    /// Sun
    'Sunrise',
    'TemperatureChange',
    'Unpause',
    'Soil',
    'Incentivization',
    /// Balances
    'InternalBalanceChanged',
    /// Field
    'PlotTransfer',
    'Sow',
    'Harvest',
    /// Silo
    'AddDeposit',
    'RemoveDeposit',
    'RemoveDeposits',
    'StalkBalanceChanged(address,int256,int256)',
    /// Convert
    'Convert',
    /// Market
    'PodListingCreated',
    'PodListingFilled',
    'PodListingCancelled',
    'PodOrderCreated',
    'PodOrderFilled',
    'PodOrderCancelled',
    /// SOP
    'ClaimPlenty',
  ]

  return listen(_beanstalk, filters, handler, onClose);
}

const EventItem : React.FC<{ evt: TypedEvent<any> }> = ({ evt }) => {
  return (
    <Module title={evt.event || 'Unknown'}>
      <div className="p-2 text-xs">
        <pre>{JSON.stringify(parseArgs(omit(evt.args, ['0', '1', '2', '3', '4'])), null, 2)}</pre>
        <div>Block #{evt.blockNumber}</div>
        <div>Tx Hash: {evt.transactionHash}</div>
        <div>Tx Index: {evt.transactionIndex}</div>
        <div>Log Index: {evt.logIndex}</div>
      </div>
    </Module>
  )
}

const Events : NextPage = () => {
  const [on,   setOn]   = useState(false);
  const [evts, setEvts] = useState<TypedEvent[]>([]);
  const [failed, setFailed] = useState(false);
  const start = () => {
    setFailed(false);
    setEvts([]);
    setOn(true);
  };
  const end = () => {
    setOn(false);
  };

  useEffect(() => {
    if (!on || !wsUrl) return;
    const disconnected = () => {
      setOn(false);
      setFailed(true);
    };
    try {
      const cancel = activateListeners(wsUrl, event => setEvts(prev => [event, ...prev]), disconnected);
      return () => { cancel(); };
    } catch {
      disconnected();
    }
  }, [on])

  return (
    <Page rightHeader={
      wsUrl ? (
        <button onClick={on ? end : start}>
          {on ? 'Stop' : 'Start'} listening
        </button>
      ) : <span role="status">Event stream not configured</span>
    }>
      <div className="w-[800px] space-y-2">
        {failed && <div role="status">Event stream disconnected. Start listening to retry.</div>}
        {evts.map((evt) => (
          <EventItem
            evt={evt}
            key={`${evt.blockNumber}-${evt.logIndex}`}
          />
        ))}
      </div>
    </Page>
  )
}

export default Events