import { describe, expect, it } from "vitest";
import { buildTimelines, CASE_START } from "../lib/case-dec8-core";

// Public Solana devnet getSignaturesForAddress for LISTGATE_PUBLISHER, read 11 Dec 2026.
// Each signature identifies the original transaction at https://explorer.solana.com/?cluster=devnet.
const records = [
  {
    "text": "[189] tenmon:resolve:v1 pda=6HtmLHz7zcKeLFFDCWNE4b23wGyxwGMVFjSPM595sUFa outcome=no median=0.000108557 strike=0.01222 n=30 spacing=15 source=coingecko-15s samples=36c15503018aba278edd07a394b7db7f",
    "signature": "2kHUZrkVZdqbmJbgLr7eKJNj2HkpnPrJ8NmdHsitbq6rxcMXoggWiikVbiHB8Eqkd3wyPorNTkmzXPvuoQUNLscb",
    "time": 1796700123
  },
  {
    "text": "[196] tenmon:resolve:v1 pda=Fa6NN32nDARkJPks9WQ5N6vLqWQ3pVmKguCABUfvQNRq outcome=yes median=0.000041890392 strike=0.00003848 n=30 spacing=15 source=coingecko-15s samples=81d45e8018ca4e182374f1d951a16bb9",
    "signature": "3voDuYyZk6mMb5M4VJAtSXtu5jUgz15TzV7Q4jV8UeiFKpvZW7TBZpSHnh3BjnAwn1K7M8fXVdQg6iSv92UfD2C6",
    "time": 1796700027
  },
  {
    "text": "[156] tenmon:flag:v2 pda=Fa6NN32nDARkJPks9WQ5N6vLqWQ3pVmKguCABUfvQNRq cost=5.36e-11 safe=1.79e-11 vault=250.00 verdict=FAIL basis=quiet trades15m=0 slot=478833299",
    "signature": "3bL71tRCCUAqqdYSwp5bq1mx2iCTWEzFPYzMCQ2eKEFQ4cCYhMAtef84LTnpVbWNpEeDGuHtB4UtiWVVjhiAC3J1",
    "time": 1796699076
  },
  {
    "text": "[154] tenmon:flag:v2 pda=6HtmLHz7zcKeLFFDCWNE4b23wGyxwGMVFjSPM595sUFa cost=1.76e-8 safe=5.87e-9 vault=250.00 verdict=FAIL basis=quiet trades15m=0 slot=478833299",
    "signature": "2vVz5N1s65wWzJVZRgWBhQCy1GadLwWNWNvujyE89VWSXMysQ681ZLJ5a8Q6YNEuThmdAK2YEpBM3adhYK9wdq29",
    "time": 1796699074
  },
  {
    "text": "[124] tenmon:flag:v1 pda=Fa6NN32nDARkJPks9WQ5N6vLqWQ3pVmKguCABUfvQNRq cost=0.00 safe=0.00 vault=250.00 verdict=FAIL slot=478828696",
    "signature": "53bacaAzDjmhfgJiVq7BJfHyzJxcsaxVaKrjQ3A1C2tuGgJAZCQS7UNsLtf4eYth9KqiM9mmJryrq3NGWybZWTvG",
    "time": 1796698096
  },
  {
    "text": "[124] tenmon:flag:v1 pda=6HtmLHz7zcKeLFFDCWNE4b23wGyxwGMVFjSPM595sUFa cost=0.00 safe=0.00 vault=250.00 verdict=FAIL slot=478828676",
    "signature": "66PY63FsPrkkdajsEMShS2FEK72zw4yReyn5sV1W6dWoRR6Dt4duQjQY7vASfUcGVwAiMRqsfwJ8iM7UvLfFUgGJ",
    "time": 1796698093
  },
  {
    "text": "[247] tenmon:market:v1 id=185539470527287 pda=6HtmLHz7zcKeLFFDCWNE4b23wGyxwGMVFjSPM595sUFa pool=HrZRkhAHFTyZnsfYHWALwJYpcLdL14HTjbHcWjsp7oAW strike=0.01222 sym=Btqshld end=1796700017 dep=250 cost=1677.47 safe=559.16 target_bps=1002 hash=0a8a73db79ffe874",
    "signature": "gc8YkodpQyzR1Rc9pwPNd3KaVf3NzdQ2s6EENmPzPhUz86xp5gKz9fbVUNuAxH6sR2rAZJN3us57ckMw5Z9CPD8",
    "time": 1796692818
  },
  {
    "text": "[247] tenmon:market:v1 id=46584699197747 pda=Fa6NN32nDARkJPks9WQ5N6vLqWQ3pVmKguCABUfvQNRq pool=DhqnJHV8XKyW6nAAQ8YGRvUgsSf5LCKnkujLLWExQ47x strike=0.00003848 sym=AINEX end=1796699858 dep=250 cost=1035.72 safe=345.24 target_bps=1001 hash=7203ea943f3dc02d",
    "signature": "3eWRbouuJ5EFbWhdASU4y1kdHTyUNaYL2CjHCDYNMSArnzHHQiGpHC6k9CGRjhEzNvNfPkX8nSx7oK45KBzz1cVE",
    "time": 1796692659
  }
];

describe("8 December market history", () => {
  it("joins real opens, both flag versions and resolutions by PDA in chronological order", () => {
    const markets = buildTimelines(records);
    expect(markets.map(m => m.sym)).toEqual(["AINEX", "Btqshld"]);
    expect(markets.map(m => m.events.map(e => e.prefix))).toEqual(Array(2).fill([
      "tenmon:market:v1", "tenmon:flag:v1", "tenmon:flag:v2", "tenmon:resolve:v1",
    ]));
    expect(markets.map(m => m.events.map(e => e.fields.cost))).toEqual([
      ["1035.72", "0.00", "5.36e-11", undefined], ["1677.47", "0.00", "1.76e-8", undefined],
    ]);
    expect(markets[0]!.events[0]!.fields.basis).toBeUndefined();
  });

  it("keeps v2 resolutions and noresolve records and excludes unrelated markets", () => {
    // Mutations of the live memo exercise later formats without claiming a historical outcome.
    const resolution = records[0]!;
    const variants = ["tenmon:resolve:v2", "tenmon:noresolve:v1"].map(prefix => ({
      ...resolution, signature: prefix, text: resolution.text.replace("tenmon:resolve:v1", prefix),
    }));
    const unrelated = { ...resolution, signature: "other", text: resolution.text.replace(/pda=\S+/, "pda=other") };
    const events = buildTimelines([...records, ...variants, unrelated]).flatMap(m => m.events);
    expect(events.filter(e => variants.some(v => v.signature === e.signature))).toHaveLength(2);
    expect(events.some(e => e.signature === "other")).toBe(false);
  });

  it("limits the open date and symbol, preserves later events and all matching markets", () => {
    const open = records.at(-1)!;
    const later = { ...records[0]!, time: CASE_START + 86401 };
    const second = { ...open, signature: "test-open", text: open.text.replace(/pda=\S+/, "pda=test") };
    const ignored = [ { ...open, time: CASE_START - 1 }, { ...open, time: CASE_START + 86400 },
      { ...open, text: open.text.replace("AINEX", "OTHER") } ];
    expect(buildTimelines(ignored)).toEqual([]);
    const markets = buildTimelines([...records.slice(1), later, second, records[1]!]);
    expect(markets.filter(m => m.sym === "AINEX")).toHaveLength(2);
    expect(markets.flatMap(m => m.events).filter(e => e.signature === later.signature)).toHaveLength(1);
    expect(markets.flatMap(m => m.events).filter(e => e.signature === records[1]!.signature)).toHaveLength(1);
  });
});
