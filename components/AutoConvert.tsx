import { useEffect, useState } from 'react';
import { formatAutoConvert } from '../lib/autoConvert';
import contracts from '../lib/contracts';
import Module from './Module';

type State = Awaited<ReturnType<typeof contracts.beanstalk.getAutoConvertState>>;

export default function AutoConvert({ raw }: { raw: boolean }) {
  const [state, setState] = useState<State | null>();

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const result = await contracts.beanstalk.getAutoConvertState();
        if (mounted) setState(result);
      } catch {
        if (mounted) setState(null);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  return (
    <Module title="Auto Convert">
      {state ? (
        <>
          <dl>
            {Object.entries(formatAutoConvert(state, raw)).map(([label, value]) => (
              <div className="flex justify-between gap-2 px-2 py-1" key={label}>
                <dt>{label}</dt>
                <dd className="break-all text-right">{value}</dd>
              </div>
            ))}
          </dl>
          <details className="px-2 py-1">
            <summary className="cursor-pointer">Whitelisted Wells ({state.wells.length})</summary>
            <ul className="break-all text-xs">
              {state.wells.map((well) => <li key={well}>{well}</li>)}
            </ul>
          </details>
          <p className="px-2 py-1 text-xs text-gray-400">
            Execution also depends on protocol conditions at Sunrise.
          </p>
        </>
      ) : (
        <p className="px-2 py-1" role="status">
          {state === undefined ? 'Loading…' : 'Auto Convert data unavailable'}
        </p>
      )}
    </Module>
  );
}
