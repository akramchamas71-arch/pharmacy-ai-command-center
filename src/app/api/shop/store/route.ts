import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession, unauthorized } from "@/lib/customerAuth";
import { STORE, BRAND_CARDS } from "@/lib/cosmetics";

// The category store (groups → sub-sections, each with a product photo) and the brand cards.
// Static: built from the catalog once per server start.
export async function GET(req: NextRequest) {
  if (!getCustomerSession(req)) return unauthorized();
  return NextResponse.json({ groups: STORE, brands: BRAND_CARDS });
}
