import { useEffect, useState } from "react"
import contracts from "../lib/contracts"
import { provider } from "../lib/provider";
import { ethers } from "ethers";
import { shortenAddress } from "../lib/utils";
import { recentSunrises } from "../lib/sunrises";

const NUM_SEASONS = 5;

type Events = {
  WellOracle: { well: string; deltaB: ethers.BigNumber }[];
  TemperatureChange?: { caseId: ethers.BigNumber; absChange: number };
  Soil?: { soil: ethers.BigNumber };
};
type Seasons = Record<string, { block: number; events?: Events }>;
const none = <em>None</em>;

export function Sunrise({ season, block, events }: { season: string } & Seasons[string]) {
  const [exp, setExp] = useState(false);
  if (!events) return (
    <div className="border-gray-400 border-b px-2 py-1">
      Sunrise #{season}
      <div className="text-sm">Block {block} · Event details unavailable</div>
    </div>
  );
  const total = events.WellOracle.reduce((sum, event) => sum.add(event.deltaB), ethers.constants.Zero);
  return (
    <div key={season} className="border-gray-400 border-b px-2 py-1 hover:bg-gray-800 cursor-pointer" onClick={() => setExp(!exp)}>
      Sunrise #{season}
      {exp && (
        <div className="ml-2 mt-1 space-y-2 text-sm">
          <div>Block {block}</div>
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

export default function Sunrises() {
  const [eventsBySeason, setSeasonEvents] = useState<Seasons>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    recentSunrises(contracts.beanstalk, provider, NUM_SEASONS, (season: number, row: Seasons[string]) => {
      if (!active) return false;
      setSeasonEvents(prev => ({ ...prev, [season]: row }));
      return true;
    }).then(
      () => { if (active) setLoading(false); },
      () => { if (active) setFailed(true); }
    );
    return () => { active = false; };
  }, []);
  const seasons = Object.keys(eventsBySeason).sort((a, b) => Number(b) - Number(a));
  return (
    <div className="border border-gray-400 max-w-sm">
      <h2 className="border-b border-gray-400 bg-gray-700 px-2 py-1 font-bold">
        Sunrises
      </h2>
      {seasons.map(season => (
        <Sunrise key={season} season={season} {...eventsBySeason[season]} />
      ))}
      {failed ? <div role="status">{seasons.length ? 'Earlier Sunrises unavailable' : 'Sunrise data unavailable'}</div> :
        loading ? <div>Loading…</div> : !seasons.length ? <div>No recent Sunrise events</div> : null}
    </div>
  )
}
