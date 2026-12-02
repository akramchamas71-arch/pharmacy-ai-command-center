import catalog from "@/data/cosmetics-catalog.json";

/**
 * Cosmetics / para-pharmacy catalog for the shop's «كوزماتيك» tab. Built from the pharmacies' stock
 * (prisma/real-data/inventoryData.json), classified دواء/بارا by name (MoH registered-drug list +
 * brand/keyword rules) and approved by the owner on 2026-11-21.
 *
 * - `raw` is the exact Product.name in the database (used to find the product + live stock).
 * - `price` is the customer SELLING price in USD = the LOWEST SoftPharm price among the pharmacies that
 *   hold it (owner, 2 Dec 2026: the inventory prices are SoftPharm selling prices). null = no price on file.
 * - `image` is a path under /public (cosmetic photos to be supplied by the owner).
 */
export interface CosmeticItem {
  id: string;
  raw: string;
  name: string;
  cat: string;
  price: number | null;
  image: string | null;
}

export const COSMETIC_CATEGORIES: { key: string; label: string }[] = [
  { key: "skin", label: "🧴 عناية بالبشرة" },
  { key: "makeup", label: "💄 مكياج" },
  { key: "perfume", label: "🌸 عطور ومزيلات" },
  { key: "hair", label: "💇 شعر" },
  { key: "baby", label: "👶 أطفال وحليب" },
  { key: "body", label: "🛁 عناية شخصية" },
  { key: "dental", label: "🦷 أسنان" },
  { key: "devices", label: "🩺 أجهزة ومستلزمات" },
  { key: "food", label: "🥣 أغذية" },
];

const ALL_COSMETICS = catalog as CosmeticItem[];
/**
 * DEBORAH and LATTAFA have their own shop tabs (with their own photos and prices), so the owner asked
 * (2 Dec 2026) to drop their pharmacy-stock duplicates from the general beauty & care catalog.
 * ZIPPO items are eyewear; the owner will send a full ZIPPO catalog for a tab of their own.
 */
const OWN_TAB_BRANDS = /DEBORAH|LATT?AFA|ZIPPO/i;
export const COSMETICS = ALL_COSMETICS.filter((i) => !OWN_TAB_BRANDS.test(i.raw));
/** Every cosmetic name (including the brands above) — kept out of the medicines tab. */
export const COSMETIC_RAW_NAMES = new Set(ALL_COSMETICS.map((i) => i.raw.replace(/\s+/g, " ").trim().toUpperCase()));
