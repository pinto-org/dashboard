import AutoConvert from '../components/AutoConvert';
import React, { useState } from 'react';
import type { NextPage } from 'next'
import CallsModule from '../components/CallsModule';
import { BigNumber, ethers } from 'ethers';
import Sunrises from '../components/Sunrises';
import BeanstalkStorage from '../components/BeanstalkStorage';
import ViewFunctionCaller from '../components/ViewFunctionCaller';
import type { Beanstalk } from '../generated/Beanstalk';
import Page from '../components/layout/Page';
import { shortenAddress } from '../lib/utils';
import { BEAN, PINTOWETH, PINTOCBETH, PINTOCBBTC, PINTOUSDC, PINTOWSOL, PINTOWSTETH } from '../lib/constants';

export const localeNumber = (decimals: number, maxFractionDigits?: number) => 
  (v: ethers.BigNumber) => parseFloat(ethers.utils.formatUnits(v, decimals)).toLocaleString('en-us', { maximumFractionDigits: maxFractionDigits ?? 3 });
export const percentNumber = (decimals: number, maxFractionDigits?: number) =>
  (v: ethers.BigNumber) => `${(parseFloat(ethers.utils.formatUnits(v, decimals))*100).toFixed(maxFractionDigits ?? 4)}%`

// STALK_BDV_PRECISION is 1e10. Maximum Temperature is in 1e6
// percentage points, and percentNumber already multiplies by 100.
const formatGrownPerPdv = localeNumber(10, 4);
const formatMaxTemperature = percentNumber(8, 2);
const formatSeeds = (value: Awaited<ReturnType<Beanstalk['tokenSettings']>>) =>
  localeNumber(6)(BigNumber.from(value.stalkEarnedPerSeason));

const COL_ITEM = "space-y-4 min-w-[300px]";

const Home: NextPage = () => {
  const [raw, setRaw] = useState(false);
  const rightHeader = (
    <>
      <label htmlFor="raw">Show raw values</label>
      <input id="raw" type="checkbox" checked={raw} onChange={() => setRaw(!raw)} />
    </>
  );
  return (
    <Page rightHeader={rightHeader}>
      <div className={COL_ITEM}>
        <CallsModule
          title="Sun"
          slots={[
            ['Paused', 'paused'],
            ['Season', 'season'],
            ['Season Time', 'seasonTime']
          ]}
          raw={raw}
        />
        <Sunrises />
        <AutoConvert raw={raw} />
        <CallsModule
          title="Owner"
          slots={[
            ['Owner', 'owner', shortenAddress],
          ]}
          raw={raw}
        />
        <BeanstalkStorage displayResult={true} />
        <ViewFunctionCaller />
      </div>
      <div className={COL_ITEM}>
        <CallsModule
          title="PDV"
          slots={[
            ["Pinto", "bdv", localeNumber(6, 6), [BEAN, ethers.utils.parseUnits('1', 6)]],
            ["Pinto:cbETH", "bdv", localeNumber(6, 6), [PINTOCBETH, ethers.utils.parseUnits('1', 18)]],
            ["Pinto:cbBTC", "bdv", localeNumber(6, 6), [PINTOCBBTC, ethers.utils.parseUnits('1', 18)]],
            ["Pinto:USDC", "bdv", localeNumber(6, 6), [PINTOUSDC, ethers.utils.parseUnits('1', 18)]],
            ["Deposited Pinto PDV", "getTotalDepositedBdv", localeNumber(6, 0), [BEAN]],
            ["Deposited Pinto:WETH (former) PDV", "getTotalDepositedBdv", localeNumber(6, 0), [PINTOWETH]],
            ["Deposited Pinto:cbETH PDV", "getTotalDepositedBdv", localeNumber(6, 0), [PINTOCBETH]],
            ["Deposited Pinto:cbBTC PDV", "getTotalDepositedBdv", localeNumber(6, 0), [PINTOCBBTC]],
            ["Deposited Pinto:WSOL (former) PDV", "getTotalDepositedBdv", localeNumber(6, 0), [PINTOWSOL]],
            ["Deposited Pinto:wstETH (former) PDV", "getTotalDepositedBdv", localeNumber(6, 0), [PINTOWSTETH]],
            ["Deposited Pinto:USDC PDV", "getTotalDepositedBdv", localeNumber(6, 0), [PINTOUSDC]],
            ["Total Deposited PDV", "getTotalBdv", localeNumber(6, 0)],
          ]}
          raw={raw}
        />
      </div>
      <div className={COL_ITEM}>
        <CallsModule
          title="Convert"
          slots={[
            ["1 Pinto:WETH (former) -> Pinto",         "getAmountOut",   localeNumber(6, 6),  [PINTOWETH, BEAN, ethers.utils.parseUnits('1', 18)]],
            ["1 Pinto -> Pinto:cbETH",        "getAmountOut",   localeNumber(18, 6), [BEAN, PINTOCBETH, ethers.utils.parseUnits('1', 6)]],
            ["1 Pinto:cbETH -> Pinto",       "getAmountOut",   localeNumber(6, 6),  [PINTOCBETH, BEAN, ethers.utils.parseUnits('1', 18)]],
            ["1 Pinto -> Pinto:cbBTC",        "getAmountOut",   localeNumber(18, 12), [BEAN, PINTOCBBTC, ethers.utils.parseUnits('1', 6)]],
            ["0.000001 Pinto:cbBTC -> Pinto",        "getAmountOut",   localeNumber(6, 6),  [PINTOCBBTC, BEAN, ethers.utils.parseUnits('0.000001', 18)]],
            ["0.000001 Pinto:WSOL (former) -> Pinto",         "getAmountOut",   localeNumber(6, 6),  [PINTOWSOL, BEAN, ethers.utils.parseUnits('0.000001', 18)]],
            ["1 Pinto:wstETH (former) -> Pinto",         "getAmountOut",   localeNumber(6, 6),  [PINTOWSTETH, BEAN, ethers.utils.parseUnits('1', 18)]],
            ["1 Pinto -> Pinto:USDC",         "getAmountOut",   localeNumber(18, 6), [BEAN, PINTOUSDC, ethers.utils.parseUnits('1', 6)]],
            ["1 Pinto:USDC -> Pinto",         "getAmountOut",   localeNumber(6, 6),  [PINTOUSDC, BEAN, ethers.utils.parseUnits('1', 18)]],
            ["Max: Pinto:WETH (former) -> Pinto",      "getMaxAmountIn", localeNumber(18, 0), [PINTOWETH, BEAN]],
            ["Max: Pinto -> Pinto:cbETH",     "getMaxAmountIn", localeNumber(6, 0),  [BEAN, PINTOCBETH]],
            ["Max: Pinto:cbETH -> Pinto",     "getMaxAmountIn", localeNumber(18, 0), [PINTOCBETH, BEAN]],
            ["Max: Pinto -> Pinto:cbBTC",     "getMaxAmountIn", localeNumber(6, 0),  [BEAN, PINTOCBBTC]],
            ["Max: Pinto:cbBTC -> Pinto",     "getMaxAmountIn", localeNumber(18, 12), [PINTOCBBTC, BEAN]],
            ["Max: Pinto:WSOL (former) -> Pinto",      "getMaxAmountIn", localeNumber(18, 12), [PINTOWSOL, BEAN]],
            ["Max: Pinto:wstETH (former) -> Pinto",      "getMaxAmountIn", localeNumber(18, 0), [PINTOWSTETH, BEAN]],
            ["Max: Pinto -> Pinto:USDC",      "getMaxAmountIn", localeNumber(6, 0),  [BEAN, PINTOUSDC]],
            ["Max: Pinto:USDC -> Pinto",      "getMaxAmountIn", localeNumber(18, 0), [PINTOUSDC, BEAN]],
          ]}
          raw={raw}
          multicall={false}
        />
      </div>
      <div className={COL_ITEM}>
        <CallsModule
          title="Silo"
          slots={[
            ["Pinto Seeds", "tokenSettings", formatSeeds, [BEAN]],
            ["Pinto:cbETH Seeds", "tokenSettings", formatSeeds, [PINTOCBETH]],
            ["Pinto:cbBTC Seeds", "tokenSettings", formatSeeds, [PINTOCBBTC]],
            ["Pinto:USDC Seeds", "tokenSettings", formatSeeds, [PINTOUSDC]],
            ["Pinto Stem Tip", "stemTipForToken", undefined, [BEAN]],
            ["Pinto:cbETH Stem Tip", "stemTipForToken", undefined, [PINTOCBETH]],
            ["Pinto:cbBTC Stem Tip", "stemTipForToken", undefined, [PINTOCBBTC]],
            ["Pinto:USDC Stem Tip", "stemTipForToken", undefined, [PINTOUSDC]],
            ["Average Grown Stalk/PDV", "getAverageGrownStalkPerBdv", formatGrownPerPdv]
          ]}
          raw={raw}
        />
        <CallsModule
          title="Field"
          slots={[
            ["Pods", "totalPods", localeNumber(6, 0), [0]],
            ["Soil", "totalSoil", localeNumber(6, 0), undefined],
            ["Maximum Temperature", "maxTemperature", formatMaxTemperature, undefined],
            ["Harvested Pods", "totalHarvested", localeNumber(6, 0), [0]],
            ["Harvestable Index", "harvestableIndex", localeNumber(6, 0), [0]]
          ]}
          raw={raw}
        />
      </div>
      {/* <div className={COL_ITEM}>
        <CallsModule
          title="Fertilizer"
          slots={[
            // Whether the Fertilizer system is being used
            ['Is Fertilizing?', 'isFertilizing', undefined, undefined, 'True if Beanstalk still owes beans to Fertilizer.'],
            // BPF indices
            ['Current BPF', 'beansPerFertilizer', localeNumber(6, 6), undefined, 'The current number of Beans paid per Fertilizer.'],
            ['End BPF', 'getEndBpf', localeNumber(6, 6), undefined, 'The BPF at which Fertilizer bought during this Season will stop receiving new Bean mints.'],
            // Amounts of Fertilizer, Beans, etc.
            ['Fertilized Beans', 'totalFertilizedBeans', localeNumber(6, 0), undefined, 'Beans paid to Fertilizer.'],
            ['Unfertilized Beans', 'totalUnfertilizedBeans', localeNumber(6, 0), undefined, 'Beans owed to Fertilizer.'],
            ['Fertilized + Unfertilized Beans', 'totalFertilizerBeans', localeNumber(6, 0), undefined, 'Fertilized Beans + Unfertilized Beans'],
            ['Active Fertilizer', 'getActiveFertilizer', localeNumber(0), undefined, 'The number of Fertilizer currently receiving Bean mints.'],
            // Recapitalization Progress
            ['Remaining Recap', 'remainingRecapitalization', localeNumber(6, 0), undefined, 'The number of USDC remaining to be raised. 1 USDC can purchase 1 FERT.'], // measured in USDC
            ['Recap Paid Percent', 'getRecapPaidPercent', percentNumber(6)],
          ]}
          raw={raw}
        />
        <CallsModule
          title="Unripe"
          slots={[
            ['Is Unripe? (BEAN)', 'isUnripe', undefined, [UNRIPE_BEAN]],
            ['Is Unripe? (BEAN:wstETH)', 'isUnripe', undefined, [UNRIPE_LP]],
            ['Total Underlying (BEAN)', 'getTotalUnderlying', localeNumber(6, 0), [UNRIPE_BEAN]],
            ['Total Underlying (BEAN:wstETH)', 'getTotalUnderlying', localeNumber(18, 0), [UNRIPE_LP]],
            ['% of Sprouts Fertilized', 'getRecapPaidPercent', percentNumber(6)],
            ["Underlying Per Unripe----------", 'isUnripe', undefined, [UNRIPE_BEAN]],
            ['Penalized Underlying per Unripe (BEAN)', 'getPenalty', localeNumber(6), [UNRIPE_BEAN]],
            ['Penalized Underlying per Unripe (BEAN:wstETH)', 'getPenalty', localeNumber(18), [UNRIPE_LP]],
            ['Underlying per Unripe (BEAN)', 'getUnderlyingPerUnripeToken', localeNumber(6), [UNRIPE_BEAN]],
            ['Underlying per Unripe (BEAN:wstETH)', 'getUnderlyingPerUnripeToken', localeNumber(18), [UNRIPE_LP]],
            ["Chop Rate-------------", 'isUnripe', undefined, [UNRIPE_BEAN]],
            ['Chop Rate (BEAN)', 'getPercentPenalty', percentNumber(6), [UNRIPE_BEAN]],
            ['Chop Rate (BEAN:wstETH)', 'getPercentPenalty', percentNumber(6), [UNRIPE_LP]],
            ['% Recapitalized (BEAN)', 'getRecapFundedPercent', percentNumber(6), [UNRIPE_BEAN]],
            ['% Recapitalized (BEAN:wstETH)', 'getRecapFundedPercent', percentNumber(6), [UNRIPE_LP]],
          ]}
          raw={raw}
        />
      </div> */}
      {/* <div className={COL_ITEM}>
        <FertQueue />
      </div> */}
      <div className={COL_ITEM}>
        <CallsModule
          title="Season of Plenty"
          slots={[
            ["Rain", "rain", (value: Awaited<ReturnType<Beanstalk['rain']>>) => ({
              rootsRaw: value.roots.toString(),
              floodHarvestablePods: localeNumber(6)(value.floodHarvestablePods),
              pods: localeNumber(6)(value.pods).toString()
            })],
            ["Seasons", "time", (value: Awaited<ReturnType<Beanstalk['time']>>) => ({
              lastSopStart: value.lastSop.toString(),
              lastSopEnd: value.lastSopSeason.toString(),
              rainStart: value.rainStart.toString(),
              raining: value.raining.toString()
            })]
          ]}
          raw={raw}
        />
      </div>
      <div className="absolute bottom-2 left-0 p-2 z-50">
        <a href="https://www.netlify.com">
          <img src="https://www.netlify.com/assets/badges/netlify-badge-dark.svg" alt="Deploys by Netlify" />
        </a>
      </div>
    </Page>
  )
}

export default Home
