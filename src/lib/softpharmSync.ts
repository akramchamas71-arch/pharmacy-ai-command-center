import { prisma } from "@/lib/prisma";
import sellingPriceLists from "@/data/softpharm-selling-prices.json";
import ownerPriceList from "@/data/owner-prices.json";
import ownerImageList from "@/data/owner-images.json";
import cosmeticsCatalog from "@/data/cosmetics-catalog.json";
import { inferNames, type UnnamedRow } from "@/lib/softpharmNames";

/**
 * SoftPharm → app sync (owner's rule, 2 Dec 2026: the selling prices are the ones in SoftPharm).
 *
 * Each pharmacy's SoftPharm agent already uploads a daily report to the pharmacies dashboard database
 * (Cloudflare D1 "pharmacy-db", collection `softrep_<branch>`):
 *   - `names` / `nms*` docs: { map: { <encrypted name key>: "<item name as in SoftPharm>" } }
 *   - `sl*` docs:            { rows: [[itemId, <name key>, qty, costUsd, ...], ...] } — in-stock items only
 * This reads those docs over the Cloudflare REST API (read-only token in CF_API_TOKEN / CF_ACCOUNT_ID) and
 * writes, for every pharmacy, the SoftPharm quantity (and the selling price, see PRICES) onto the matching Inventory rows
 * (products are matched by normalized name, as in prisma/real-data/importInventory.ts). Items that SoftPharm
 * no longer lists as in stock get quantity 0; their last price is kept.
 *
 * PRICES (fixed 2 Dec 2026): the price columns of the `sl` rows are COST values (they equal the "Theoretical
 * Cost" of SoftPharm's stock evaluation report), not selling prices, so they are never written as the shop
 * price any more. Selling prices come from src/data/softpharm-selling-prices.json, built from each pharmacy's
 * "Theoretical Stock Periodical Evaluation" report (Current Price column). A pharmacy without a list keeps
 * the prices it already has.
 */
const D1_DATABASE_ID = process.env.SOFTPHARM_D1_ID ?? "e33b9db7-9912-415b-aaf1-48a5f743b357";

const BRANCH_WHATSAPP: Record<string, string> = {
  ras: "+96179046726",
  yahya: "+96176725839",
  pharmacare: "+96176799764",
  taleb: "+96181012766",
  jawadcare: "+96171595850",
  assi: "+96181944168",
};

const norm = (n: string) => n.replace(/\s+/g, " ").trim().toUpperCase();

type PriceList = { asOf: string; prices: Record<string, number> };
const SELLING: Record<string, Map<string, number>> = Object.fromEntries(
  Object.entries(sellingPriceLists as unknown as Record<string, PriceList | string>)
    .filter((e): e is [string, PriceList] => typeof e[1] === "object" && !!e[1]?.prices)
    .map(([k, v]) => [k, new Map(Object.entries(v.prices).map(([n, p]) => [norm(n), p]))])
);

/**
 * The app's product names come from SoftPharm's database, which cuts long names (e.g. "...SALICYLIC A"), while
 * the stock reports print them in full ("...SALICYLIC ACID") — and sometimes the other way round. The pharmacists
 * were right that every item has a price (owner, 3 Dec 2026): when the exact name is missing, take the report
 * line whose name starts with ours (or ours with it), as long as every such line agrees on the price.
 */
function sellingPrice(list: Map<string, number> | undefined, name: string): number | undefined {
  if (!list) return undefined;
  const exact = list.get(name);
  if (exact !== undefined) return exact;
  if (name.length < 15) return undefined;
  let found: number | undefined;
  for (const [k, p] of list) {
    if (k.startsWith(name) || (k.length >= 25 && name.startsWith(k))) {
      if (found !== undefined && found !== p) return undefined;
      found = p;
    }
  }
  return found;
}

/** Prices the owner gave for items SoftPharm has no price for (src/data/owner-prices.json); they win over everything. */
const OWNER_PRICES = new Map<string, number>(
  Object.entries(ownerPriceList as Record<string, unknown>)
    .filter((e): e is [string, number] => typeof e[1] === "number")
    .map(([n, p]) => [norm(n), p])
);

/**
 * Last resort for rows still at $0: the price the beauty catalog shows customers (owner, 6 Dec 2026 — items he had
 * priced kept appearing under «بلا سعر» in the dashboard because SoftPharm and the selling list had none for them).
 */
const CATALOG_PRICES = new Map<string, number>(
  (cosmeticsCatalog as { raw: string; price?: number | null }[])
    .filter((i) => typeof i.price === "number" && i.price > 0)
    .map((i) => [norm(i.raw), i.price as number])
);

async function d1(sql: string, params: string[] = []) {
  const acc = process.env.CF_ACCOUNT_ID;
  const token = process.env.CF_API_TOKEN;
  if (!acc || !token) throw new Error("CF_ACCOUNT_ID / CF_API_TOKEN are not set");
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/d1/database/${D1_DATABASE_ID}/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params }),
  });
  const body = (await res.json()) as { success: boolean; errors?: { message: string }[]; result?: { results: Record<string, unknown>[] }[] };
  if (!res.ok || !body.success) throw new Error(`D1 ${res.status}: ${body.errors?.map((e) => e.message).join("; ") ?? "error"}`);
  return body.result?.[0]?.results ?? [];
}

/** name (normalized) → { qty, price } for one pharmacy, from its latest SoftPharm report. */
async function readBranch(key: string) {
  const docs = (await d1(
    "SELECT id, data FROM documents WHERE collection = ? AND (id = 'names' OR id LIKE 'nms%' OR id LIKE 'sl%')",
    [`softrep_${key}`]
  )) as { id: string; data: string }[];
  const names = new Map<string, string>();
  const rows: unknown[][] = [];
  for (const d of docs) {
    const j = JSON.parse(d.data) as { map?: Record<string, string>; rows?: unknown[][] };
    if (d.id === "names" || d.id.startsWith("nms")) for (const [h, n] of Object.entries(j.map ?? {})) names.set(h, n);
    else rows.push(...(j.rows ?? []));
  }
  // Recover names the dashboard does not have (see softpharmNames.ts).
  const toRow = (r: unknown[]): UnnamedRow => ({ key: String(r[1]), qty: Math.round(Number(r[2]) || 0), costs: [Number(r[3]) || 0] });
  const inferred = inferNames(
    key,
    names,
    rows.filter((r) => !names.has(String(r[1]))).map(toRow),
    rows.filter((r) => names.has(String(r[1]))).map(toRow)
  );
  console.log(`[softpharm] names ${JSON.stringify(inferred.stats)} e.g. ${JSON.stringify(inferred.sample ?? [])}`);
  const out = new Map<string, { qty: number; price: number }>();
  let unnamed = 0;
  for (const r of rows) {
    const name = names.get(String(r[1])) ?? inferred.names.get(String(r[1]));
    if (!name) { unnamed++; continue; }
    const qty = Math.max(0, Math.round(Number(r[2]) || 0));
    const price = Math.round((Number(r[3]) || 0) * 100) / 100;
    const k = norm(name);
    const prev = out.get(k);
    out.set(k, { qty: (prev?.qty ?? 0) + qty, price: price > 0 ? price : prev?.price ?? 0 });
  }
  return { items: out, unnamed };
}

export interface SyncReport { branch: string; items: number; updated: number; created: number; zeroed: number; notInApp: number; unnamed: number }

export async function syncSoftpharm(): Promise<SyncReport[]> {
  // Owner photos for products outside the beauty catalog (src/data/owner-images.json).
  for (const [name, url] of Object.entries(ownerImageList as Record<string, string>)) {
    if (name.startsWith("_") || typeof url !== "string") continue;
    await prisma.product.updateMany({ where: { name, NOT: { imageUrl: url } }, data: { imageUrl: url } });
  }

  const branches = await prisma.branch.findMany({ select: { id: true, whatsappNumber: true } });
  const products = await prisma.product.findMany({ select: { id: true, name: true } });
  const productId = new Map<string, string>(products.map((p: { id: string; name: string }) => [norm(p.name), p.id]));
  const productName = new Map<string, string>(products.map((p: { id: string; name: string }) => [p.id, norm(p.name)]));
  const reports: SyncReport[] = [];

  for (const [key, wa] of Object.entries(BRANCH_WHATSAPP)) {
    const branch = branches.find((b: { whatsappNumber: string | null }) => b.whatsappNumber === wa);
    if (!branch) continue;
    const { items, unnamed } = await readBranch(key);
    const selling = SELLING[key];
    if (items.size < 50) {
      // A near-empty report means the agent did not upload properly — never wipe stock because of it.
      reports.push({ branch: key, items: items.size, updated: 0, created: 0, zeroed: 0, notInApp: 0, unnamed });
      continue;
    }
    const inv = (await prisma.inventory.findMany({
      where: { branchId: branch.id },
      select: { id: true, productId: true, qtyOnHand: true, price: true },
    })) as { id: string; productId: string; qtyOnHand: number; price: { toString(): string } }[];
    const invByProduct = new Map(inv.map((i) => [i.productId, i]));
    const seen = new Set<string>();
    let updated = 0, created = 0, zeroed = 0, notInApp = 0;
    const ops: ReturnType<typeof prisma.inventory.update>[] = [];
    const creates: { productId: string; branchId: string; qtyOnHand: number; price: number }[] = [];

    for (const [name, it] of items) {
      const pid = productId.get(name);
      if (!pid) { notInApp++; continue; }
      seen.add(pid);
      const row = invByProduct.get(pid);
      const sell = OWNER_PRICES.get(name) ?? sellingPrice(selling, name);
      // New rows: the selling price when known; otherwise SoftPharm's cost as a placeholder (as the original
      // import did) so the item is not shown free — replaced as soon as that pharmacy's price list arrives.
      if (!row) { creates.push({ productId: pid, branchId: branch.id, qtyOnHand: it.qty, price: sell ?? (it.price > 0 ? it.price : CATALOG_PRICES.get(name) ?? 0) }); continue; }
      const cur = Number(row.price.toString());
      const price = sell ?? (cur > 0 ? cur : CATALOG_PRICES.get(name) ?? cur);
      if (row.qtyOnHand !== it.qty || Number(row.price.toString()) !== price) {
        ops.push(prisma.inventory.update({ where: { id: row.id }, data: { qtyOnHand: it.qty, price } }));
        updated++;
      }
    }
    // Items the dashboard has no name for (its name list is older than the stock report) cannot be
    // matched, so "not in the report" does not mean "out of stock" for that pharmacy: only zero stock
    // when every in-stock item of the report could be named.
    for (const row of unnamed === 0 ? inv : []) {
      if (!seen.has(row.productId) && row.qtyOnHand > 0) {
        ops.push(prisma.inventory.update({ where: { id: row.id }, data: { qtyOnHand: 0 } }));
        zeroed++;
      }
    }
    // Selling prices also apply to rows that are out of stock today.
    if (selling || OWNER_PRICES.size || CATALOG_PRICES.size) {
      for (const row of inv) {
        if (seen.has(row.productId)) continue;
        const pn = productName.get(row.productId) ?? "";
        const cur = Number(row.price.toString());
        const sell = OWNER_PRICES.get(pn) ?? sellingPrice(selling, pn) ?? (cur > 0 ? undefined : CATALOG_PRICES.get(pn));
        if (sell !== undefined && cur !== sell) {
          ops.push(prisma.inventory.update({ where: { id: row.id }, data: { price: sell } }));
          updated++;
        }
      }
    }
    for (let i = 0; i < ops.length; i += 200) await prisma.$transaction(ops.slice(i, i + 200));
    for (let i = 0; i < creates.length; i += 500) {
      const r = await prisma.inventory.createMany({ data: creates.slice(i, i + 500), skipDuplicates: true });
      created += r.count;
    }
    reports.push({ branch: key, items: items.size, updated, created, zeroed, notInApp, unnamed });
  }
  return reports;
}

/**
 * One-off repair (2 Dec 2026): the first sync zeroed stock of items it could not name. Put back the quantity
 * those rows had (from the stock import, prisma/real-data/inventoryData.json) for rows zeroed in that run.
 * Idempotent: a repaired row gets a new updatedAt, so it is never touched again.
 */
export async function repairFirstSyncZeroing() {
  const { readFileSync } = await import("fs");
  const { join } = await import("path");
  let data: { products: string[]; branches: Record<string, [number, number, number, string | null, number][]> };
  try {
    data = JSON.parse(readFileSync(join(process.cwd(), "prisma/real-data/inventoryData.json"), "utf-8"));
  } catch {
    return { repaired: 0, note: "inventoryData.json not found" };
  }
  const branches = await prisma.branch.findMany({ select: { id: true, whatsappNumber: true } });
  let repaired = 0;
  for (const [key, wa] of Object.entries(BRANCH_WHATSAPP)) {
    const branch = branches.find((b: { whatsappNumber: string | null }) => b.whatsappNumber === wa);
    if (!branch || !data.branches[key]) continue;
    const septQty = new Map<string, number>();
    for (const [pi, qty] of data.branches[key]) if (qty > 0) septQty.set(norm(data.products[pi]), qty);
    const rows = (await prisma.inventory.findMany({
      where: {
        branchId: branch.id,
        qtyOnHand: 0,
        updatedAt: { gte: new Date("2026-12-02T09:19:00Z"), lte: new Date("2026-12-02T09:23:00Z") },
      },
      select: { id: true, product: { select: { name: true } } },
    })) as { id: string; product: { name: string } }[];
    const ops = rows
      .map((r) => ({ id: r.id, q: septQty.get(norm(r.product.name)) ?? 0 }))
      .filter((r) => r.q > 0)
      .map((r) => prisma.inventory.update({ where: { id: r.id }, data: { qtyOnHand: r.q } }));
    for (let i = 0; i < ops.length; i += 200) await prisma.$transaction(ops.slice(i, i + 200));
    repaired += ops.length;
  }
  return { repaired };
}
