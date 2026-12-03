import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/apiGuard";
import { PERMISSIONS } from "@/lib/rbac";
import { saveDraft } from "@/lib/catalogDrafts";

// Save (or clear) a staff-typed price draft for one item at one pharmacy. Not visible in the app until published.
export async function POST(req: NextRequest) {
  const s = await requirePermission(req, PERMISSIONS.PRODUCTS_MANAGE);
  if (s instanceof NextResponse) return s;
  const b = (await req.json().catch(() => null)) as { branchId?: string; productId?: string; price?: number | null } | null;
  if (!b?.branchId || !b.productId) return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
  if (s.branchId && s.branchId !== b.branchId) return NextResponse.json({ error: "هذه ليست صيدليتك" }, { status: 403 });
  const price = b.price === null || b.price === undefined ? null : Number(b.price);
  if (price !== null && !(price > 0 && price < 100000)) return NextResponse.json({ error: "السعر غير صالح" }, { status: 400 });
  await saveDraft(b.branchId, b.productId, price === null ? null : Math.round(price * 100) / 100, s.userId);
  return NextResponse.json({ ok: true });
}
