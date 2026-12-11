# ListGate recording script

| Time | Screen URL | What is on screen | Narration |
|---|---|---|---|
| 0:00–0:20 | [Home][home] | Start on “Know what it costs to fake a price.” Move to **Check a coin**. | In 2022, Solend reported $1.26 million in bad debt after its USDH oracle relied on one thin pool. If you open a market on a new token, how much can you put at stake before its price becomes too cheap to move? |
| 0:20–0:50 | [Figure / SOL][pool] | Show the mint check, then the pool’s verdict with its slot and oracle profile. Hold on **What flips it** and point to the size threshold in the current read. | Here’s Figure. CoinGecko matches the mint to its listing. ListGate reads the pool reserves and fees from Solana. It compares the estimated cost of moving the oracle price with the payout at the size I picked. This line tells me where the verdict changes. That gives me a concrete size to reconsider before opening the market. |
| 0:50–1:20 | [Measured price returns][measured] | TODO(depends: a verified, locked measurement). Frame the UTC window and busy and quiet rows together. Keep the attribution visible. Read one observed result in the marked pause. | The model assumes other traders can correct a price move. Here we check what happened in CoinGecko’s trade history. [Read the locked busy-pool result here.] The quiet pools are alongside it. The table separates moves that stayed displaced from those too close to the end to judge. A return tells us the price moved back. It can’t tell us who moved it. |
| 1:20–1:50 | [AU79 devnet market][market] | Show **Sized by the gate** with cost, largest safe market and actual opening deposit. Move to **Resolution evidence** and point to the strike, median and outcome. | Here’s a market that went through the gate on devnet. You can see the sizing limit and the deposit it actually opened with. At settlement, ListGate took the median of CoinGecko candle samples. For this market the median was below the strike. The outcome was NO, and the published evidence lets you check that decision. |
| 1:50–2:20 | [Figure verdict re-run][verdict] | Frame **VERIFIED** and the memo-versus-recomputed values. Click **Tamper with one number**. Hold on **REFUSED** and the hash mismatch. | Back to Figure. This is its saved verdict. The public memo commits to the input, so anyone can fetch it and repeat the calculation. The saved verdict was WARN, with a size limit of $603.73. Both match. Now I’ll change the quote reserve in a browser copy. Watch the hash check fail. The verifier refuses the altered input. You can try this yourself without a wallet. |
| 2:20–2:30 | [December case][case] | TODO(depends: case page deployed). Frame Btqshld’s opening cost and later FAIL re-check. | Here’s why a listing needs a re-check. After Btqshld opened, the estimated cost fell below a cent. ListGate stopped new buys. |
| 2:30–2:40 | [Refusals][refusals] | Show the stopped-market entry and its memo link. | This page keeps the decision visible. A launcher can see when buys stopped and check the signed record. |
| 2:40–2:50 | [Home][home] | End on **Check a coin** and the app URL. | Next we want to cover concentrated-liquidity pools. Try a mint, check the size, and re-run the evidence at ListGate. |

## Before recording

- Open the tabs in table order. Use the Figure pool for the **live** verdict, then use its saved signature `2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C` for Tamper. A fresh pool read can give a different verdict. [Live pool][pool] · [Saved verdict][verdict]
- Preload the resolved AU79 market and expand its evidence panel if needed. Its opening memo identifies the market address. Both its opening record and its resolution re-ran as VERIFIED on 11 December 2026 at 08:13 UTC. [Opening record][sizing] · [Resolution record][resolution]
- TODO(number: busy-pool median observed return time in seconds, from the locked /measured table). Write down the memo link and UTC read time beside the spoken value. If the group has no median, say so and read a labelled count from the same table. At 08:11 UTC on 11 December 2026 the page said “No locked measurement yet.” [Measurement][measured]
- At the same check, the case page and the judges route were unavailable. Recheck the case shot before the take. The closing shot uses the live home page. Optional judges landing shot: TODO(depends: /judges deployed). [Case][case] · [Judges][judges]
- Record the app window only. Keep keys, `.env` files and the Vercel dashboard off screen. Leave the time, source labels and CoinGecko attribution in frame when showing data.

## Sources for the spoken claims

- Solend’s reported bad debt and the single-pool USDH feed, read 11 December 2026 at 08:11 UTC. [Contemporary report quoting Solend and Anatoly Yakovenko](https://www.theblock.co/news/defi/2022-11-02-solend-exploited-attack-182055)
- Figure’s saved verdict and the Tamper control, read 11 December 2026 at 08:13 UTC. The recording uses the saved input for the integrity check. [Verdict][verdict]
- Btqshld’s opening memo and signed FAIL re-check, read 11 December 2026 at 08:02 UTC. The re-check carries the sub-cent estimate. [Opening memo](https://explorer.solana.com/tx/gc8YkodpQyzR1Rc9pwPNd3KaVf3NzdQ2s6EENmPzPhUz86xp5gKz9fbVUNuAxH6sR2rAZJN3us57ckMw5Z9CPD8?cluster=devnet) · [Re-check memo](https://explorer.solana.com/tx/2vVz5N1s65wWzJVZRgWBhQCy1GadLwWNWNvujyE89VWSXMysQ681ZLJ5a8Q6YNEuThmdAK2YEpBM3adhYK9wdq29?cluster=devnet)

[home]: https://listgate.vercel.app
[pool]: https://listgate.vercel.app/pool/GseMAnNDvntR5uFePZ51yZBXzNSn7GdFPkfHwfr6d77J
[measured]: https://listgate.vercel.app/measured
[market]: https://listgate.vercel.app/markets/HDgGD3zyo7S7XrFoqVPLA3Cfd64SSrLDhuFrPPSWA6Su
[verdict]: https://listgate.vercel.app/verify/2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C
[case]: https://listgate.vercel.app/cases/dec-8
[refusals]: https://listgate.vercel.app/refusals
[judges]: https://listgate.vercel.app/judges
[sizing]: https://listgate.vercel.app/verify/pdKPHHRQED5V1RoQEV12ci25pCGPeDAkfRotXpfvZbc3MBnqRnW4Qzfhn1FKy1m8g4xRtFngCmWRib3V8w726FT
[resolution]: https://listgate.vercel.app/verify/PAYFdn5Mqq41mq7LQAFgE7vSQ6sYJBpz9hmRAT7hk8xHePSfPee2HUkaXM8TrNDkuGJzM4FhTbjcmScNib2j2Uc
