import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/apiGuard";
import { PERMISSIONS } from "@/lib/rbac";
import { publishDrafts } from "@/lib/catalogDrafts";

// «نقل إلى التطبيق»: write the pending price drafts onto the pharmacy prices the app shows.
export async function POST(req: NextRequest) {
  const s = await requirePermission(req, PERMISSIONS.PRODUCTS_MANAGE);
  if (s instanceof NextResponse) return s;
  const b = (await req.json().catch(() => ({}))) as { branchId?: string };
  const branchId = s.branchId ?? b.branchId ?? undefined;
  const r = await publishDrafts(branchId || undefined);
  return NextResponse.json({ ok: true, ...r });
}
