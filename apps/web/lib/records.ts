import type { GlyphName } from "@/components/Glyph";

// Historical records only. The dates, signatures and displayed values are from
// README.md, “Re-run any verdict” and “Measured, not assumed”. Never mix them
// with the live board or use them for sizing.
interface RecordLink {
  label: string;
  icon: GlyphName;
  subject: string;
  metric: string;
  value: string;
  detail: string;
  signature: string;
}

export const published = [
  {
    label: "Verdict",
    icon: "rerun",
    subject: "Figure / SOL",
    metric: "Rounded limit in the v1 memo",
    value: "$603.73",
    detail: "WARN at $1,000. The last passing cent is $603.72 at mainnet slot 480,028,573.",
    signature: "2GR3hQm9nrmmM9BiKFD9S9AjKHWNzpyWZtPv1KxNmvEbZ6jsqqLWEf3e3JZ4y3agJnmJwyQ6Z6iSSDKvag8k1e3C",
  },
  {
    label: "Market sizing",
    icon: "paths",
    subject: "AU79",
    metric: "Estimated cost to fake the outcome",
    value: "$8,452.15",
    detail: "The market opened with a 250 tUSD deposit on devnet.",
    signature: "pdKPHHRQED5V1RoQEV12ci25pCGPeDAkfRotXpfvZbc3MBnqRnW4Qzfhn1FKy1m8g4xRtFngCmWRib3V8w726FT",
  },
  {
    label: "Resolution",
    icon: "memo",
    subject: "AU79",
    metric: "Median settlement price",
    value: "$0.59982914",
    detail: "The median fell below the $0.6316 strike. This NO result used only 15 distinct candles for 30 samples.",
    signature: "PAYFdn5Mqq41mq7LQAFgE7vSQ6sYJBpz9hmRAT7hk8xHePSfPee2HUkaXM8TrNDkuGJzM4FhTbjcmScNib2j2Uc",
  },
  {
    label: "Measurement",
    icon: "clock",
    subject: "PumpSwap",
    metric: "Trades in the study",
    value: "14,586",
    detail: "The study tracked price reversals across 51 pools between 05:53 and 08:13 UTC.",
    signature: "5NhDd84BG9Nmg5utAmAQHno1RCwxmptGw1qPsb1xSgpJtoUfjmqErbL81PeNgsKxoMtdaFEVD8ED5a92fM1cmZRE",
  },
] as const satisfies readonly RecordLink[];
