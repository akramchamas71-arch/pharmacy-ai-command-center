import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, unauthorized } from "@/lib/customerAuth";
import { COSMETICS, COSMETIC_CATEGORIES } from "@/lib/cosmetics";

const PAGE = 40;

interface Row {
  id: string; name: string; type: string; imageUrl: string | null;
  inventory: { qtyOnHand: number; qtyReserved: number; price: { toString(): string } }[];
}

// Browse the cosmetics catalog by category (or search inside it). Never says which pharmacy has an
// item; price is the lowest selling price across pharmacies when known, otherwise null.
export async function GET(req: NextRequest) {
  if (!getCustomerSession(req)) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const cat = sp.get("cat") ?? "skin";
  const q = (sp.get("q") ?? "").trim().toUpperCase();
  const offset = Math.max(0, Number(sp.get("offset")) || 0);

  const terms = q.split(/\s+/).filter(Boolean);
  const all = COSMETICS.filter((i) =>
    terms.length ? terms.every((t) => i.name.toUpperCase().includes(t)) : i.cat === cat
  ).sort((a, b) => Number(!!b.image) - Number(!!a.image));

  // Resolve a page against the live database: only products that still exist and are in stock.
  const out: object[] = [];
  let cursor = offset;
  while (out.length < PAGE && cursor < all.length) {
    const slice = all.slice(cursor, cursor + PAGE * 2);
    cursor += slice.length;
    const products: Row[] = await prisma.product.findMany({
      where: { name: { in: slice.flatMap((i) => i.raws ?? [i.raw]) } },
      select: {
        id: true, name: true, type: true, imageUrl: true,
        inventory: { where: { branch: { status: "ACTIVE" } }, select: { qtyOnHand: true, qtyReserved: true, price: true } },
      },
    });
    const byName = new Map<string, Row>(products.map((p: Row) => [p.name, p]));
    for (const i of slice) {
      // One card per product, even when pharmacies spell it differently (see sameProductKey).
      const variants = (i.raws ?? [i.raw]).map((r) => byName.get(r)).filter((p): p is Row => !!p);
      let best: { id: string; type: string; imageUrl: string | null; price: number } | null = null;
      let stock = 0;
      for (const p of variants) {
        for (const r of p.inventory) {
          const free = r.qtyOnHand - r.qtyReserved;
          if (free <= 0) continue;
          stock += free;
          // SoftPharm selling price (synced): the lowest among the pharmacies that have it in stock.
          const v = Number(r.price.toString());
          if (v > 0 && (!best || v < best.price)) best = { id: p.id, type: p.type, imageUrl: p.imageUrl, price: v };
        }
      }
      if (stock <= 0) continue;
      const pick = best ?? (() => { const p = variants.find((v) => v.inventory.some((r) => r.qtyOnHand - r.qtyReserved > 0))!; return { id: p.id, type: p.type, imageUrl: p.imageUrl, price: i.price ?? 0 }; })();
      out.push({ id: pick.id, name: i.name, type: pick.type, price: best ? best.price : i.price, image: i.image ?? pick.imageUrl, available: true });
      if (out.length >= PAGE) {
        cursor = cursor - slice.length + slice.indexOf(i) + 1;
        break;
      }
    }
  }

  return NextResponse.json({
    categories: COSMETIC_CATEGORIES,
    items: out,
    nextOffset: cursor < all.length ? cursor : null,
  });
}
