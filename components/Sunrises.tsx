import { useEffect, useState } from "react"
import contracts from "../lib/contracts"
import { provider } from "../lib/provider";
import { ethers } from "ethers";
import { shortenAddress } from "../lib/utils";
import { groupSunrises, sunriseRanges } from "../lib/sunrises";

const NUM_SEASONS = 5;
const EVENT_NAMES = ['Sunrise', 'WellOracle', 'TemperatureChange', 'Soil'];

type Seasons = Record<string, {
  WellOracle: { well: string; deltaB: ethers.BigNumber }[];
  TemperatureChange?: { caseId: ethers.BigNumber; absChange: number };
  Soil?: { soil: ethers.BigNumber };
}>;
const none = <em>None</em>;

export function Sunrise({ season, events }: { season: string, events: Seasons[string] }) {
  const [exp, setExp] = useState(false);
  const total = events.WellOracle.reduce((sum, event) => sum.add(event.deltaB), ethers.constants.Zero);
  return (
    <div key={season} className="border-gray-400 border-b px-2 py-1 hover:bg-gray-800 cursor-pointer" onClick={() => setExp(!exp)}>
      Sunrise #{season}
      {exp && (
        <div className="ml-2 mt-1 space-y-2 text-sm">
          <div>
            <h2 className="font-bold">WellOracle</h2>
            {events.WellOracle.length ? (
              <div className="ml-2">
                {events.WellOracle.map(({ well, deltaB }, i) => (
                  <div key={i} title={well}>{shortenAddress(well)} ΔP: {ethers.utils.formatUnits(deltaB, 6)}</div>
                ))}
                <div>Sum of reported ΔP before caps: {ethers.utils.formatUnits(total, 6)}</div>
              </div>
            ) : none}
          </div>
          <div>
            <h2 className="font-bold">TemperatureChange</h2>
            {events.TemperatureChange ? (
              <div className="ml-2">
                <div>caseId: {events.TemperatureChange.caseId.toString()}</div>
                <div>Change: {ethers.utils.formatUnits(events.TemperatureChange.absChange, 6)} percentage points</div>
              </div>
            ) : none}
          </div>
          <div>
            <h2 className="font-bold">Soil</h2>
            {events.Soil ? (
              <div className="ml-2">Soil: {ethers.utils.formatUnits(events.Soil.soil, 6)}</div>
            ) : none}
          </div>
        </div>
      )}
    </div>
  )
}

async function recentSunrises(): Promise<Seasons> {
  const head = await provider.getBlockNumber();
  const current = await contracts.beanstalk.season({ blockTag: head });
  const count = Math.min(NUM_SEASONS, current + 1);
  const abi = contracts.beanstalk.interface;
  // All four events index the Season as the first topic after the signature.
  const topics = [
    EVENT_NAMES.map(name => abi.getEventTopic(name)),
    Array.from({ length: count }, (_, i) => ethers.utils.hexZeroPad(ethers.utils.hexlify(current - i), 32)),
  ];
  const ranges = sunriseRanges(head, count);
  const logs = await Promise.all(ranges.map(range =>
    provider.getLogs({ address: contracts.beanstalk.address, topics, ...range })
  ));
  return groupSunrises(logs.flat().map(log => ({
    ...abi.parseLog(log),
    transactionHash: log.transactionHash,
    logIndex: log.logIndex,
  })));
}

export default function Sunrises() {
  const [eventsBySeason, setSeasonEvents] = useState<Seasons | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    recentSunrises().then(
      seasons => { if (active) setSeasonEvents(seasons); },
      () => { if (active) setFailed(true); }
    );
    return () => { active = false; };
  }, []);
  return (
    <div className="border border-gray-400 max-w-sm">
      <h2 className="border-b border-gray-400 bg-gray-700 px-2 py-1 font-bold">
        Sunrises
      </h2>
      {failed ? <div role="status">Sunrise data unavailable</div> :
        !eventsBySeason ? <div>Loading…</div> :
        !Object.keys(eventsBySeason).length ? <div>No recent Sunrise events</div> :
        Object.keys(eventsBySeason).sort((a, b) => Number(b) - Number(a)).map(season => (
          <Sunrise key={season} season={season} events={eventsBySeason[season]} />
        ))
      }
    </div>
  )
}
