# ListGate operator pilot

**Status** — proposed, no participant confirmed. This is a usability test with historical data. No wallet, payment, deployment or transaction is needed.

**First candidate** — a market creator or product engineer at Percolator Trade. Its [public guide](https://percolator.trade/guide) describes permissionless market creation and DEX price sources including PumpSwap. The pilot tests whether the decision aid is useful. It makes no claim about that platform's deployed parameters or security.

## Invitation draft

> Would you try a five-minute listing decision using a recorded Solana pool? ListGate estimates the cost of moving a reference price and compares it with a position's payout. We'd like to learn whether that changes the limit you'd set and what evidence you'd need to trust it. The replay runs in your browser without a wallet or API key.

## Five-minute session

1. Before opening the simulator, ask how the operator currently chooses a per-position limit for a thin PumpSwap pool. Record the rule and the first limit they would test.
2. Open `/simulate` in the build under review. Ask the operator to decide whether to accept the saved Figure / SOL limit, reduce it, or decline. Ask what they think PASS guarantees.
3. Ask them to find the highest passing amount and try one cent above it. Observe which control they use and whether they can explain the change.
4. Reset, remove half the liquidity, and ask for a new decision. Ask where in their existing workflow a warning would help.
5. Ask them to compare the memo with the original evidence and try the local tamper check. Ask which additional data, if any, they need before using this alongside their current process.

## Evidence and evaluation

The facilitator can check the [Figure record](https://listgate.vercel.app/verify/2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C). At mainnet slot 480028573 on 11 Dec 2026, the original keeper median model returns WARN at $1,000. The last passing cent is $603.72. The historical v1 memo rounded to $603.73. Removing 50% from both reserves is a manual scenario that returns FAIL at $1,000. Fast correction is assumed. [Data provided by CoinGecko](https://www.coingecko.com/en/api).

Record the participant's role, date, initial limit, decision after each step, elapsed time, any misunderstanding and one requested change. Ask permission before quoting anyone. Report the number of completed sessions and changed decisions together. A changed decision alone does not establish that a loss was prevented.

**Next decision** — if the operator can explain the threshold and requests an integration, test the read-only `GET /api/gate` response alongside their process. Use `flips.size.warnAboveUsd` for the last passing cent. If the primary pain is monitoring, prioritize alerts when the same size crosses a threshold. If the model is unclear, improve the explanation before expanding coverage.
