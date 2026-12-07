# Pitch video script (target 2:50, hard limit 3:00)

Live app: https://tenmon-pink.vercel.app

Record at 1440×900 or larger, browser zoom 100%. Open the live app and let the home page finish loading (the board and the
sphere fill in after a few seconds). Say the numbers you actually see on screen, not the example numbers below (they are from
7 Dec). Never show a terminal with keys, the Vercel settings page or any `.env` file.

**Before recording (about 15 minutes ahead):** open one market for the "resolved" shot. On a coin's page choose +5% and
10 min, press "Open a gated market", press "Get 100 test tUSD", buy YES and NO, wait until 45 s after the end, then press
"Resolve with TenMon". Keep that tab. (Or use the market already resolved on 7 Dec: `/markets/Ev2XMefe4iBWJhT4zPKVDWFuSyED92XS5BEayGcKJNdf`.)
Opening markets is limited to one per 5 minutes per visitor, so do not open several in a row.

| Time | Screen | Voice |
|---|---|---|
| 0:00–0:15 | Home hero: the halftone globe, the headline revealing, the ticker of newest coins | "Every perp and prediction market trusts a price. For a new Solana coin that price comes from one thin pool. In 2022 a pump that reportedly cost about 600 dollars left Solend with 1.26 million of bad debt." |
| 0:15–0:35 | Scroll to "Everything a listing gate needs": live prices ticking, then the verdict card | "TenMon answers one question before anyone lists a coin: what does it cost to fake its price? These prices are read from each pool on Solana every few seconds. Here, a thousand-dollar market is not safe: faking a 10 percent move costs only 2.5 times what it pays out; the bar is 3." |
| 0:35–0:55 | "See the gate in action": click Cost data, then Attack paths; point at "200 OK · …ms" | "This is the gate as an API, live calls for a real coin. It prices four attack paths, from an atomic bundle to holding the price against arbitrage, and returns every number with its source, slot and exactness." |
| 0:55–1:05 | Coverage: drag the sphere; hover a red-ringed coin | "Every new PumpSwap coin, priced as it lands. Red rings are coins a thousand-dollar market would not survive." |
| 1:05–1:30 | Click a coin. The big cost, switch oracle tabs, move the size slider to the max safe size, glance at the live chart | "Against a keeper that takes a median, a 10 percent push costs this much; against a spot oracle, this much. TenMon shows both. Here is the largest market that still passes, and the chart shows what each price level costs to reach." |
| 1:30–2:00 | Scroll to "Open a gated prediction market": pick +5% and 10 min, press it; the market page opens. Point at "Sized by TenMon's gate" | "Now the gate opens the market itself. This is a PREDICT pm-AMM market on devnet: will this coin be above this price in ten minutes? TenMon priced what it costs to fake the answer, and put in only a third of that as liquidity. If no safe size exists, it refuses." |
| 2:00–2:20 | Press "Get 100 test tUSD", type 10, press "Buy YES"; the YES chance moves; open "view tx" | "A burner wallet in the browser, free test dollars, one click to buy YES. The trade is a real pm-AMM swap on Solana devnet." |
| 2:20–2:40 | Switch to the resolved market tab: "NO won", the Resolution panel (median of 30 samples, strike, outcome), open "memo on Solana" | "When it ends, TenMon resolves from the median of 30 prices, 15 seconds apart. To fake it you must hold the price for 16 of them, about four minutes, and that is exactly the cost the gate priced. The samples' hash is on Solana, so anyone can check the answer." |
| 2:40–2:50 | Back to the home CTA band "Check a coin before you list it" | "Reads via Helius, markets on PREDICT's pm-AMM, data from CoinGecko, open source. TenMon: know what it costs to fake a price before you put money behind it." |

Do not claim endorsement by any sponsor or protocol.
