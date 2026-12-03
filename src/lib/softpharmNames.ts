import stockReports from "@/data/softpharm-stock-reports.json";

/**
 * Recover the names of SoftPharm items that the dashboard has no name for (3 Dec 2026).
 *
 * The SoftPharm agent uploads each in-stock item as [itemId, <encrypted name>, qty, cost, ...]; the dashboard
 * only knows the names whose encrypted form was seen in an old product list. Each pharmacy's "Theoretical Stock
 * Periodical Evaluation" report (src/data/softpharm-stock-reports.json: [name, qty, costUsd]) lists every
 * in-stock item by name, so an unnamed item is the report item that:
 *   - is not already named in the dashboard,
 *   - has the same quantity and the same cost (cost at 89,500 or 90,000 LBP/$),
 *   - has a name whose length fits the encrypted length (16-byte blocks, PKCS#7 padding),
 *   - and agrees with every 16-byte block we can check: SoftPharm encrypts blockwise with a fixed key, so two
 *     names with the same first 16 characters get the same first encrypted block. Blocks seen in the already
 *     named items form a codebook.
 * A match is used only when it is the single candidate for that item and that item is its only candidate.
 * The same procedure is run on the already named items (hiding their names) to measure its accuracy; names
 * are applied only when that self-test is at least MIN_PRECISION.
 */
export const MIN_PRECISION = 0.97;

type ReportRow = [string, number, number];
const REPORTS = stockReports as unknown as Record<string, ReportRow[]>;

const enc = new TextEncoder();
const b64 = (s: string) => Buffer.from(s, "base64");
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

/** Plaintext 16-byte blocks of a name as SoftPharm would encrypt it (UTF-8 + PKCS#7). */
function plainBlocks(name: string): string[] {
  const raw = enc.encode(name);
  const pad = 16 - (raw.length % 16);
  const all = new Uint8Array(raw.length + pad);
  all.set(raw);
  all.fill(pad, raw.length);
  const out: string[] = [];
  for (let i = 0; i < all.length; i += 16) out.push(hex(all.subarray(i, i + 16)));
  return out;
}
function cipherBlocks(key: string): string[] {
  const b = b64(key);
  const out: string[] = [];
  for (let i = 0; i < b.length; i += 16) out.push(hex(b.subarray(i, i + 16)));
  return out;
}

export type UnnamedRow = { key: string; qty: number; costs: number[] };

function costOk(costs: number[], b: number) {
  if (!(b > 0)) return false;
  const alts = [b, (b * 89500) / 90000, (b * 90000) / 89500];
  return costs.some((a) => a > 0 && alts.some((x) => Math.abs(x - a) <= Math.max(0.004, 0.002 * a)));
}

/**
 * @param named   encrypted key → name (as stored in the dashboard)
 * @param rows    the items to name (encrypted key, qty, cost)
 * @param report  the pharmacy's report rows
 * @param exclude names that are already taken (not candidates)
 */
function match(named: Map<string, string>, rows: UnnamedRow[], report: ReportRow[], exclude: Set<string>) {
  // Codebook: block index 0 is safe for any mode with a fixed IV; other blocks are used only in ECB mode.
  const first = new Map<string, string>(); // plain → cipher (block 0)
  const firstRev = new Map<string, string>();
  const ecb = new Map<string, string>(); // plain → cipher (any position)
  const ecbRev = new Map<string, string>();
  let conflicts = 0;
  for (const [k, n] of named) {
    const p = plainBlocks(n), c = cipherBlocks(k);
    if (p.length !== c.length) continue;
    first.set(p[0], c[0]); firstRev.set(c[0], p[0]);
    for (let i = 0; i < p.length; i++) {
      const prev = ecb.get(p[i]);
      if (prev && prev !== c[i]) conflicts++;
      ecb.set(p[i], c[i]); ecbRev.set(c[i], p[i]);
    }
  }
  const isEcb = conflicts === 0;
  const pool = report.filter((r) => !exclude.has(r[0].toUpperCase()));
  const byQty = new Map<number, ReportRow[]>();
  for (const r of pool) (byQty.get(r[1]) ?? byQty.set(r[1], []).get(r[1])!).push(r);

  const fits = (row: UnnamedRow, name: string) => {
    const p = plainBlocks(name), c = cipherBlocks(row.key);
    if (p.length !== c.length) return false;
    for (let i = 0; i < p.length; i++) {
      if (i > 0 && !isEcb) break;
      const fwd = (i === 0 ? first : ecb).get(p[i]);
      if (fwd !== undefined && fwd !== c[i]) return false;
      const rev = (i === 0 ? firstRev : ecbRev).get(c[i]);
      if (rev !== undefined && rev !== p[i]) return false;
    }
    return true;
  };

  // Repeat: every sure match removes that name and that item, which can make others unique.
  const out = new Map<string, string>();
  const takenNow = new Set<string>();
  let left = rows;
  for (let round = 0; round < 6 && left.length; round++) {
    const cand = new Map<string, string[]>();
    const usedBy = new Map<string, number>();
    for (const row of left) {
      const list = (byQty.get(row.qty) ?? [])
        .filter((r) => !takenNow.has(r[0]) && costOk(row.costs, r[2]) && fits(row, r[0]))
        .map((r) => r[0]);
      cand.set(row.key, list);
      for (const n of list) usedBy.set(n, (usedBy.get(n) ?? 0) + 1);
    }
    let added = 0;
    for (const [k, list] of cand)
      if (list.length === 1 && usedBy.get(list[0]) === 1) { out.set(k, list[0]); takenNow.add(list[0]); added++; }
    if (!added) break;
    left = left.filter((r) => !out.has(r.key));
  }
  return { out, isEcb };
}

/**
 * Infer names for one pharmacy. `namedRows` are in-stock rows whose name is known (for the self-test).
 * Returns key → name for unnamed rows (empty when the self-test is below MIN_PRECISION), plus stats.
 */
export function inferNames(branch: string, named: Map<string, string>, unnamed: UnnamedRow[], namedRows: UnnamedRow[]) {
  const report = REPORTS[branch];
  if (!report?.length) return { names: new Map<string, string>(), stats: { branch, report: 0 } };

  // Self-test: hide a fifth of the named in-stock rows and see whether they get their true names back.
  const hidden = namedRows.filter((_, i) => i % 5 === 0);
  const hiddenKeys = new Set(hidden.map((r) => r.key));
  const knownForTest = new Map([...named].filter(([k]) => !hiddenKeys.has(k)));
  const takenForTest = new Set([...knownForTest.values()].map((n) => n.toUpperCase()));
  const test = match(knownForTest, hidden, report, takenForTest).out;
  let right = 0;
  for (const [k, n] of test) if (n.toUpperCase() === (named.get(k) ?? "").toUpperCase()) right++;
  const precision = test.size ? right / test.size : 0;

  const taken = new Set([...named.values()].map((n) => n.toUpperCase()));
  const { out, isEcb } = match(named, unnamed, report, taken);
  const stats = {
    branch,
    report: report.length,
    unnamed: unnamed.length,
    inferred: out.size,
    selfTest: { hidden: hidden.length, answered: test.size, right, precision: Math.round(precision * 1000) / 1000 },
    ecb: isEcb,
    applied: precision >= MIN_PRECISION,
  };
  return { names: precision >= MIN_PRECISION ? out : new Map<string, string>(), stats, sample: [...out.values()].slice(0, 8) };
}
