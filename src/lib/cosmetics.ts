import catalog from "@/data/cosmetics-catalog.json";
import unavailable from "@/data/unavailable.json";

/** Names the owner marked «غير متوفر» — hidden everywhere (see src/data/unavailable.json). */
export const UNAVAILABLE_NAMES: string[] = unavailable.names;
const UNAVAILABLE = new Set(UNAVAILABLE_NAMES);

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
  /** All raw names of the same product (pharmacies spell it differently); see sameProductKey. */
  raws?: string[];
  /** Optional: items with the same group are one product even when their names differ a lot. */
  group?: string;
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
/**
 * The pharmacies spell the same product differently ("CERELAC WHEAT HONEY 125G", "CERELAC WHEAT HONEY 125 G",
 * "CERELAC WHEAT AND HONEY 125g"), which showed it several times with different prices (owner, 3 Dec 2026).
 * Names that agree once case, spacing, punctuation, "AND/WITH/&", the space before a unit and word order are
 * ignored are one product: shown once, with the stock of all of them and the lowest price.
 */
export function sameProductKey(name: string) {
  return name
    .toUpperCase()
    .replace(/&/g, " ")
    .replace(/(\d)\s+(G|GR|GM|KG|ML|L|MG|CM|MM|PCS|PC|P|CAPS|TABS)\b/g, "$1$2")
    .replace(/\bGR\b|\bGM\b/g, "G")
    .replace(/(\d)(GR|GM)\b/g, "$1G")
    .replace(/[^A-Z0-9.+/\u0600-\u06FF]+/g, " ")
    .split(" ")
    .filter((w) => w && w !== "AND" && w !== "WITH" && w !== "X")
    .sort()
    .join(" ");
}
const groups = new Map<string, CosmeticItem[]>();
for (const i of ALL_COSMETICS.filter((i) => !OWN_TAB_BRANDS.test(i.raw) && !UNAVAILABLE.has(i.raw))) {
  const k = i.group ?? sameProductKey(i.raw);
  (groups.get(k) ?? groups.set(k, []).get(k)!).push(i);
}
export const COSMETICS: CosmeticItem[] = [...groups.values()].map((g) => {
  const lead = g.find((i) => i.image) ?? g[0];
  return { ...lead, raws: g.map((i) => i.raw) };
});
/** Every cosmetic name (including the brands above) — kept out of the medicines tab. */
export const COSMETIC_RAW_NAMES = new Set(ALL_COSMETICS.map((i) => i.raw.replace(/\s+/g, " ").trim().toUpperCase()));
