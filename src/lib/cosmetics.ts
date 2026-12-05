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

/**
 * Shop sections the owner asked for (5 Dec 2026), cutting across the stock categories by product name:
 * shampoo, hair dye, food, diapers, men's care (Durex, sprays, razors), women's care (Private, Always,
 * razors), baby milk and feeding bottles. An item may sit in more than one section.
 */
const MEN = /DUREX|CONDOM|SENSINITY|SNIPER|\bSURE\b|SHAV|AFTER ?SHAVE|\bAXE\b|\bMEN\b|\bMAN\b|HOMME|\bBIC\b|\bDORCA\b|\bASTOR\b|GILLET+E|BLUE ?(II|2|3)|MACH ?3|RAZOR|BLADE/;
const WOMEN_ONLY = /VENUS|LADY|WOMEN|FEMME|PINK/;
export const SECTIONS: { key: string; label: string; test: (i: CosmeticItem) => boolean }[] = [
  { key: "shampoo", label: "🧴 الشامبو", test: (i) => /SHAMP|SHAPOO|SHAMPOING/.test(i.raw.toUpperCase()) },
  { key: "haircolor", label: "🎨 صبغة الشعر", test: (i) => /KOLESTON|COLOR NAT|COLOU?R NATURALS|EXCELLENCE|CASTING|PALETTE|HAIR COLOU?R|DEXE|HENNA|IGORA|PREFERENCE|NUTRISSE|OLIA\b/.test(i.raw.toUpperCase()) },
  { key: "diapers", label: "🧷 الحفاضات", test: (i) => /DIAPER|COUCHE|HAPPIES|PAMPERS|HUGGIES|MOLFIX|BUMBLE|\bPANTS\b|ADULT DIAP/.test(i.raw.toUpperCase()) && !/WIPE|LINGETTE|RASH|CREAM|CREME|BALM|SPRAY|OINT/.test(i.raw.toUpperCase()) },
  { key: "milk", label: "🍼 حليب الأطفال", test: (i) => /APTAMIL|NOVALAC|BEBELAC|\bNAN\b|SIMILAC|GUIGOZ|BLEDILAC|MODILAC|NUTRILON|ENFAMIL|COMPLAIT|NIDO|BIOMIL|ISOMIL|ALFARE|NEOCATE|PRONUTRA|\bHIPP\b/.test(i.raw.toUpperCase()) },
  { key: "bottles", label: "🍼 الرضاعات والمصّاصات", test: (i) => i.cat === "baby" && /BIBERON|BOTTLE|NIPPLE|TEAT|TETINE|PACIF|SUCETTE|MAMILLA|FEEDER|SIPPY|ORTHODON/.test(i.raw.toUpperCase()) && !/WATER BOTTLE|STAINLESS/.test(i.raw.toUpperCase()) },
  { key: "men", label: "🧔 العناية للرجل", test: (i) => { const r = i.raw.toUpperCase(); return MEN.test(r) && !WOMEN_ONLY.test(r) && !/TOOTH|DENT/.test(r); } },
  { key: "women", label: "👩 العناية للمرأة", test: (i) => { const r = i.raw.toUpperCase(); return /PRIVATE|ALWAYS|\bNANA\b|KOTEX|INTIM|SANITARY|PANTY ?LINER|TAMPON/.test(r) || (WOMEN_ONLY.test(r) && /RAZOR|BLADE|GILLET+E|VENUS|SHAV|\bBIC\b|DORCA|VIEL/.test(r)); } },
  { key: "food", label: "🥣 الأغذية", test: (i) => i.cat === "food" },
];

/** One shop tab per brand (owner, 5 Dec 2026). Matched on the product name. */
export const BRANDS: { key: string; label: string; re: RegExp }[] = ([
  ["OPTIMAL", "Optimal"], ["LOREAL|L'OREAL|ELVIVE", "L’Oréal"], ["MAYBELLINE", "Maybelline"], ["GARNIER|ULTRA DOUX|COLOR NAT", "Garnier"],
  ["SAMOA", "Samoa"], ["NIVEA", "Nivea"], ["KOLESTON|WELLA", "Wella Koleston"], ["HAPPIES", "Happies"], ["BEESLINE", "Beesline"],
  ["PRIVATE", "Private"], ["AVENE", "Avène"], ["CLEO.?DENT", "Cleo-Dent"], ["DOVE", "Dove"], ["COSMALINE", "Cosmaline"],
  ["SENSODYNE", "Sensodyne"], ["COLGATE", "Colgate"], ["VICHY", "Vichy"], ["GILLET+E", "Gillette"], ["ECLADERM", "Ecladerm"],
  ["VASELINE", "Vaseline"], ["NANA", "Nana"], ["BIODERMA", "Bioderma"], ["DUCRAY", "Ducray"], ["REXONA", "Rexona"],
  ["LRP|LA ROCHE", "La Roche-Posay"], ["SVR", "SVR"], ["MANDY", "Mandy"], ["NOVALAC", "Novalac"], ["PARODONTAX", "Parodontax"],
  ["APTAMIL", "Aptamil"], ["CERAVE", "CeraVe"], ["MALIZIA", "Malizia"], ["HUGGIES", "Huggies"], ["NEUTROGENA", "Neutrogena"],
  ["AFRODITA", "Afrodita"], ["CANDEREL", "Canderel"], ["FORAMEN", "Foramen"], ["JOHNSON|J&J", "Johnson’s"], ["MUSTELA", "Mustela"],
  ["VIEL", "Viel"], ["LISTERINE", "Listerine"], ["VEET", "Veet"], ["EUCERIN", "Eucerin"], ["MIXA", "Mixa"], ["TUBBEES", "Tubbees"],
  ["DUREX", "Durex"], ["PANTENE", "Pantene"], ["AXE\\b", "Axe"], ["NIDO", "Nido"], ["CERELAC", "Cerelac"], ["ALWAYS", "Always"],
  ["PAMPERS", "Pampers"], ["KLORANE", "Klorane"], ["SEBAMED", "Sebamed"], ["BEPANTHEN", "Bepanthen"], ["ADERMA|A-DERMA", "A-Derma"],
] as [string, string][]).map(([re, label]) => ({ key: label.toUpperCase().replace(/[^A-Z]/g, ""), label, re: new RegExp(`(^|[^A-Z])(${re})`) }));

/** Items of a shop listing key: a stock category, a section key, or "b:<brand key>". */
export function inListing(i: CosmeticItem, key: string) {
  if (key.startsWith("b:")) {
    const b = BRANDS.find((x) => x.key === key.slice(2));
    return !!b && b.re.test(i.raw.toUpperCase());
  }
  const s = SECTIONS.find((x) => x.key === key);
  return s ? s.test(i) : i.cat === key;
}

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
