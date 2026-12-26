const WIN = /^(won|paid|enrolled|solved|delivered|booked|sold|closed won|done)$/i;
const LOSS = /^(lost|dropped|overdue|unqualified|cancelled|closed lost)$/i;
const PALETTE = ["#3355ff", "#7c4dff", "#0891b2", "#c98500", "#e0457b", "#0b0d12"];
/** The colour of a stage: green when it's won, red when it's lost, otherwise by its place in the pipeline. */
export const stageTone = (s: string, i: number) => (WIN.test(s) ? "#0fa47a" : LOSS.test(s) ? "#e5483a" : PALETTE[i % PALETTE.length]);
/** The stage to offer as the next step. Nothing after a win, and never a loss. */
export const stageAfter = (stages: string[], s: string) => { const next = stages[stages.indexOf(s) + 1]; return next && !WIN.test(s) && !LOSS.test(s) && !LOSS.test(next) ? next : undefined; };
