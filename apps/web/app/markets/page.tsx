import { marketsHome } from "@/lib/markets-home";
import { Discovery, Featured, GateNotes, Traction } from "@/components/markets/HomeSections";
import { MarketList } from "@/components/markets/MarketList";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Markets() {
  const data = await marketsHome();
  return <>
    <header className="mx-head"><div><div className="mx-kicker">PREDICT / pm-AMM</div><h1>ListGate Markets</h1></div>
      <span className="mx-status">{data.fixture ? "Recorded devnet fixture" : "Solana devnet"}</span></header>
    <Featured m={data.featured} fixture={data.fixture} at={data.at}/>
    <Traction data={data}/>
    <Discovery data={data}/>
    <MarketList markets={data.markets} fixture={data.fixture} at={data.at}/>
    <GateNotes refusals={data.refusals}/>
  </>;
}
