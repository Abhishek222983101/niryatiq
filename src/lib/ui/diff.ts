export type Seg = { t: string; changed: boolean };
/** Character diff by longest common subsequence: what changed between two short printed values. */
export function charDiff(a: string, b: string): { from: Seg[]; to: Seg[] } {
  const n = a.length, m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const from: Seg[] = [], to: Seg[] = [];
  const push = (arr: Seg[], ch: string, changed: boolean) => { const last = arr[arr.length - 1]; if (last && last.changed === changed) last.t += ch; else arr.push({ t: ch, changed }); };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { push(from, a[i], false); push(to, b[j], false); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push(from, a[i], true); i++; }
    else { push(to, b[j], true); j++; }
  }
  while (i < n) push(from, a[i++], true);
  while (j < m) push(to, b[j++], true);
  return { from, to };
}
