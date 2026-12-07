# Pitch video script (target 2:45, hard limit 3:00)

Live app: https://tenmon-pink.vercel.app

Record at 1440×900 or larger, browser zoom 100%. Open the live app and let the home page finish loading (the board and the
sphere fill in after a few seconds). Say the numbers you actually see on screen, not the example numbers below (they are from
7 Dec). Never show a terminal with keys, the Vercel settings page or any `.env` file.

| Time | Screen | Voice |
|---|---|---|
| 0:00–0:20 | Home hero: the halftone globe, the headline revealing, the ticker of newest coins | "Every perp and prediction market trusts a price. For a new Solana coin that price comes from one thin pool. In 2022 a pump that reportedly cost about 600 dollars left Solend with 1.26 million of bad debt. TenMon answers one question before anyone lists a coin: what does it cost to fake its price?" |
| 0:20–0:45 | Scroll to "Everything a listing gate needs": live prices ticking, then the verdict card | "These prices are read from each pool on Solana every few seconds. And this is the question a market creator should ask: is it safe to open a thousand-dollar market on this coin? Here, no. Faking a 10 percent move costs only 2.5 times what the market pays out; the bar is 3." |
| 0:45–1:15 | "See the gate in action": click Cost data, Attack paths, then Price data; point at the response panel's "200 OK · …ms" | "This is the gate as an API. Every tab is a live call for a real coin. It prices four attack paths — an atomic bundle, a leader window, timed pushes at each oracle sample, and holding the price against arbitrage — and returns every number with its source, slot and exactness." |
| 1:15–1:35 | Coverage: drag the sphere of newest coins; hover a red-ringed coin | "Every new PumpSwap coin, priced as it lands. Red rings are the coins a thousand-dollar market would not survive. Right now that's" — read the count — "of the newest coins." |
| 1:35–2:15 | Click a coin. On the coin page: the big cost, switch oracle tabs, move the market-size slider to the max safe size, then scroll to the live chart | "One coin. Against a keeper that takes a median, pushing it 10 percent costs this much; against a spot oracle, this much. The real cost sits between them, and TenMon shows both. Here is the largest market that still passes. And this is the live chart: the dashed lines are what it costs to push the price to each level." |
| 2:15–2:35 | Press "Publish to devnet", open the explorer link, show the memo | "A verdict is a record, not a screenshot. TenMon recomputes on the server and writes it to Solana with the hash of its exact inputs, so anyone can check what was claimed, and when." |
| 2:35–2:50 | Back to the home CTA band "Check a coin before you list it" | "Reads via Helius, market data from CoinGecko, open source. TenMon: know what it costs to fake a price before you put money behind it." |

Do not claim endorsement by any sponsor or protocol.
