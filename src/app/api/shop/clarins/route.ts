import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, unauthorized } from "@/lib/customerAuth";
import { CLARINS_CATALOG, CLARINS_CATEGORIES } from "@/lib/clarins";

// Prices come from SoftPharm (synced into Inventory); the catalog price is only a fallback.
export async function GET(req: NextRequest) {
  if (!getCustomerSession(req)) return unauthorized();
  const rows = (await prisma.product.findMany({
    where: { name: { in: CLARINS_CATALOG.map((i) => i.raw) } },
    select: { name: true, inventory: { where: { qtyOnHand: { gt: 0 } }, select: { price: true } } },
  })) as { name: string; inventory: { price: { toString(): string } }[] }[];
  const live = new Map<string, number>();
  for (const r of rows) {
    const ps = r.inventory.map((x) => Number(x.price.toString())).filter((v) => v > 0);
    if (ps.length) live.set(r.name, Math.min(...ps));
  }
  return NextResponse.json(
    {
      categories: CLARINS_CATEGORIES,
      items: CLARINS_CATALOG.map((i) => ({ id: i.id, brand: i.brand, name: i.name, cat: i.cat, price: live.get(i.raw) ?? i.price, shades: i.shades ?? null, image: i.image ?? "/icons/v2/icon-512.png", images: i.images })),
    },
    { headers: { "Cache-Control": "private, max-age=600" } }
  );
}
