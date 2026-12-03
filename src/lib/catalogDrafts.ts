import { prisma } from "@/lib/prisma";

/**
 * Prices typed by staff for items that have no price (owner, 3 Dec 2026). They are kept as DRAFTS — the
 * customer app does not see them — until someone presses «نقل إلى التطبيق», which writes them onto the
 * pharmacy's Inventory price. The SoftPharm sync only overwrites a price when the pharmacy's SoftPharm
 * report has one, so a published manual price stays until SoftPharm itself prices the item.
 *
 * Stored in its own small table (created on first use) so no database migration is needed.
 */
let ready: Promise<unknown> | null = null;
function ensureTable() {
  ready ??= prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS catalog_price_drafts (
      branch_id    TEXT NOT NULL,
      product_id   TEXT NOT NULL,
      price        NUMERIC(12,2) NOT NULL,
      updated_by   TEXT,
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      published_at TIMESTAMPTZ,
      PRIMARY KEY (branch_id, product_id)
    )`);
  return ready;
}

export type Draft = { branchId: string; productId: string; price: number; updatedAt: Date; publishedAt: Date | null };

export async function listDrafts(branchId?: string): Promise<Draft[]> {
  await ensureTable();
  const rows = (await (branchId
    ? prisma.$queryRawUnsafe(`SELECT branch_id, product_id, price::float AS price, updated_at, published_at FROM catalog_price_drafts WHERE branch_id = $1`, branchId)
    : prisma.$queryRawUnsafe(`SELECT branch_id, product_id, price::float AS price, updated_at, published_at FROM catalog_price_drafts`))) as {
    branch_id: string; product_id: string; price: number; updated_at: Date; published_at: Date | null;
  }[];
  return rows.map((r) => ({ branchId: r.branch_id, productId: r.product_id, price: Number(r.price), updatedAt: r.updated_at, publishedAt: r.published_at }));
}

export async function saveDraft(branchId: string, productId: string, price: number | null, userId: string) {
  await ensureTable();
  if (price === null) {
    await prisma.$executeRawUnsafe(`DELETE FROM catalog_price_drafts WHERE branch_id = $1 AND product_id = $2 AND published_at IS NULL`, branchId, productId);
    return;
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO catalog_price_drafts (branch_id, product_id, price, updated_by, updated_at, published_at)
     VALUES ($1, $2, $3, $4, now(), NULL)
     ON CONFLICT (branch_id, product_id) DO UPDATE SET price = EXCLUDED.price, updated_by = EXCLUDED.updated_by, updated_at = now(), published_at = NULL`,
    branchId, productId, price, userId
  );
}

/** Writes every unpublished draft (optionally of one pharmacy) onto Inventory.price. */
export async function publishDrafts(branchId?: string) {
  const pending = (await listDrafts(branchId)).filter((d) => !d.publishedAt);
  let applied = 0;
  for (const d of pending) {
    const r = await prisma.inventory.updateMany({ where: { branchId: d.branchId, productId: d.productId }, data: { price: d.price } });
    applied += r.count;
    await prisma.$executeRawUnsafe(
      `UPDATE catalog_price_drafts SET published_at = now() WHERE branch_id = $1 AND product_id = $2`,
      d.branchId, d.productId
    );
  }
  return { drafts: pending.length, applied };
}
