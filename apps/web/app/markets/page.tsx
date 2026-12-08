import { marketsHome } from "@/lib/markets-home";
import { Discovery, Featured, GateNotes, Traction } from "@/components/markets/HomeSections";
import { MarketList } from "@/components/markets/MarketList";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Markets() {
  const data = await marketsHome();
  return <>
    <header className="mx-head"><div><div className="mx-kicker">PREDICT / pm-AMM</div><h1>TenMon Markets</h1></div>
      <span className="mx-status">Solana devnet</span></header>
    {data.fixture && <p className="mx-banner">Recorded devnet fixture · 7 Dec 2026</p>}
    <Featured m={data.featured} fixture={data.fixture}/>
    <Traction data={data}/>
    <Discovery data={data}/>
    <MarketList markets={data.markets}/>
    <GateNotes refusals={data.refusals}/>
  </>;
}
