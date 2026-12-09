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
  /** Genuine designer perfume (owner, 9 Dec 2026): listed in the «عطور أصلية» tab. */
  original?: boolean;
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
  { key: "original", label: "✨ عطور أصلية", test: (i) => !!i.original },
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
  const sub = inStoreSub(i, key);
  if (sub !== null) return sub;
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

/* ---------------- Category store (owner, 5 Dec 2026: "like Purplle", our colours) ---------------- */
type Sub = { key: string; ar: string; en: string; test: (i: CosmeticItem, r: string) => boolean };
const has = (re: RegExp) => (_: CosmeticItem, r: string) => re.test(r);
const inCat = (cats: string[], re?: RegExp, not?: RegExp) => (i: CosmeticItem, r: string) =>
  cats.includes(i.cat) && (!re || re.test(r)) && (!not || !not.test(r));
const SUN = /SPF|SUN|SOLAIRE|PHOTODERM|ANTHELIOS|SOLEIL|ECRAN|SUNSCREEN|\bUV\b|PHOTO/;
const CLEAN = /CLEANS|WASH|NETTOY|MICELL|MOUSS|FOAM|TONER|TONIQUE|LAVANT|DEMAQ|REMOVER|EXFOL|SCRUB|GOMMAGE|PEEL/;
const SUBS: Sub[] = [
  { key: "sunscreen", ar: "واقي الشمس", en: "Sunscreen", test: inCat(["skin", "body"], SUN, /SHAMP/) },
  { key: "serum", ar: "سيروم", en: "Serums", test: inCat(["skin"], /SERUM|SÉRUM|AMPOUL|ESSENCE|BOOSTER|CONCENTRATE/) },
  { key: "moisturizer", ar: "مرطّب الوجه", en: "Moisturizers", test: inCat(["skin"], /CREAM|CREME|CRÈME|MOIST|HYDRA|EMULS|FLUID|BAUME|BALM|NIGHT|NUIT|JOUR|\bDAY\b/, new RegExp(`${SUN.source}|${CLEAN.source}|EYE|YEUX|MASK`)) },
  { key: "cleanser", ar: "غسول ومنظّف", en: "Cleansers", test: inCat(["skin"], CLEAN) },
  { key: "facemask", ar: "ماسكات ولصقات", en: "Masks & patches", test: inCat(["skin"], /MASK|MASQUE|PATCH|STRIP/) },
  { key: "eyecare", ar: "محيط العين", en: "Eye care", test: inCat(["skin"], /EYE|YEUX|CONTOUR/) },
  { key: "lips", ar: "الشفاه", en: "Lips", test: inCat(["makeup"], /LIP|ROUGE|GLOSS|LEVRE|LÈVRE|KISS/) },
  { key: "foundation", ar: "كريم أساس وبودرة", en: "Face makeup", test: inCat(["makeup"], /FOUNDATION|FOND DE TEINT|POWDER|POUDRE|CONCEAL|CORRECT|\bBB\b|PRIMER|BLUSH|BRONZ|HIGHLIGHT|COMPACT|COVER|ERASER|FIT ME|SKIN ENVY/) },
  { key: "eyes", ar: "العيون والحواجب", en: "Eyes & brows", test: inCat(["makeup"], /MASCARA|EYE|LINER|KAJAL|KHOL|KOHL|SHADOW|BROW|LASH|CRAYON|SKY HIGH/) },
  { key: "nails", ar: "الأظافر", en: "Nails", test: inCat(["makeup", "body"], /NAIL|VERNIS|POLISH|ONGLE|TOP COAT|BASE COAT|HARDENER/) },
  { key: "shampoo", ar: "الشامبو", en: "Shampoo", test: has(/SHAMP|SHAPOO|SHAMPOING/) },
  { key: "hairmask", ar: "بلسم وماسك", en: "Conditioner & masks", test: inCat(["hair"], /CONDITION|APRES|APRÈS|MASK|MASQUE|BALSAM|LEAVE|HAIR FOOD/, /SHAMP/) },
  { key: "haircolor", ar: "صبغة الشعر", en: "Hair dye", test: has(/KOLESTON|COLOR NAT|COLOU?R NATURALS|EXCELLENCE|CASTING|PALETTE|HAIR COLOU?R|DEXE|HENNA|IGORA|PREFERENCE|NUTRISSE|OLIA\b/) },
  { key: "hairoil", ar: "زيوت وتصفيف", en: "Oils & styling", test: inCat(["hair"], /OIL|HUILE|SERUM|SPRAY|GEL|WAX|CREAM|CREME|MOUSSE|LOTION/, /SHAMP|CONDITION|MASK|MASQUE|KOLESTON|COLOR|COLOUR/) },
  { key: "originalperfume", ar: "عطور أصلية", en: "Designer perfumes", test: (i) => !!i.original },
  { key: "deodorant", ar: "مزيلات العرق", en: "Deodorants", test: inCat(["perfume", "body"], /DEO|ROLL ?ON|ANTI.?PERS|STICK/) },
  { key: "bodycare", ar: "لوشن وغسول الجسم", en: "Body lotion & wash", test: inCat(["body"], /LOTION|BODY|SHOWER|DOUCHE|SOAP|SAVON|WASH|BATH|HAND|FOOT|PIED|MAIN/, /RAZOR|BLADE|WAX|STRIP|DEO/) },
  { key: "depilation", ar: "إزالة الشعر", en: "Hair removal", test: inCat(["body", "devices", "skin"], /WAX|STRIP|DEPIL|ÉPIL|EPIL|VEET|VIEL|HAIR REMOV|CIRE|\bNAIR\b/, /BROW|LASH/) },
  { key: "men", ar: "للرجل", en: "For men", test: (i) => SECTIONS.find((s) => s.key === "men")!.test(i) },
  { key: "women", ar: "للمرأة", en: "For women", test: (i) => SECTIONS.find((s) => s.key === "women")!.test(i) },
  { key: "milk", ar: "حليب الأطفال", en: "Baby milk", test: (i) => SECTIONS.find((s) => s.key === "milk")!.test(i) },
  { key: "bottles", ar: "رضّاعات ومصّاصات", en: "Bottles & pacifiers", test: (i) => SECTIONS.find((s) => s.key === "bottles")!.test(i) },
  { key: "diapers", ar: "الحفاضات", en: "Diapers", test: (i) => SECTIONS.find((s) => s.key === "diapers")!.test(i) },
  { key: "babycare", ar: "عناية الطفل", en: "Baby care", test: inCat(["baby"], /CREAM|CREME|WIPE|LINGET|SHAMP|LOTION|OIL|HUILE|POWDER|BATH|WASH|RASH|BALM|CHANGE|SOAP|COLOGNE/) },
  { key: "toothpaste", ar: "معجون الأسنان", en: "Toothpaste", test: inCat(["dental"], /PASTE|DENTIFRICE|\d+ ?ML|\d+ ?G\b|GEL|WHITENING|SENSITIVE/, /BRUSH|BROSSE|MOUTH|RINSE|FLOSS|LISTERINE|INTERDENT|STRIP/) },
  { key: "toothbrush", ar: "فراشي وخيط", en: "Brushes & floss", test: inCat(["dental"], /BRUSH|BROSSE|FLOSS|INTERDENT|TOOTHPICK|TONGUE/) },
  { key: "mouthwash", ar: "غسول الفم", en: "Mouthwash", test: inCat(["dental"], /MOUTH|RINSE|LISTERINE|BAIN DE BOUCHE|SPRAY/) },
  { key: "devices", ar: "أجهزة ومستلزمات", en: "Devices & supplies", test: inCat(["devices"]) },
  { key: "food", ar: "الأغذية", en: "Food", test: inCat(["food"]) },
];
const STORE_GROUPS: { key: string; ar: string; en: string; subs: string[] }[] = [
  { key: "skin", ar: "العناية بالبشرة", en: "Skincare", subs: ["sunscreen", "serum", "moisturizer", "cleanser", "facemask", "eyecare"] },
  { key: "makeup", ar: "المكياج", en: "Makeup", subs: ["lips", "foundation", "eyes", "nails"] },
  { key: "hair", ar: "العناية بالشعر", en: "Haircare", subs: ["shampoo", "hairmask", "haircolor", "hairoil"] },
  { key: "body", ar: "العناية الشخصية", en: "Personal care", subs: ["originalperfume", "men", "women", "deodorant", "depilation", "bodycare"] },
  { key: "baby", ar: "الأم والطفل", en: "Mother & baby", subs: ["milk", "bottles", "diapers", "babycare"] },
  { key: "dental", ar: "صحة الفم والأسنان", en: "Oral care", subs: ["toothpaste", "toothbrush", "mouthwash"] },
  { key: "health", ar: "الصحة والتغذية", en: "Health & food", subs: ["devices", "food"] },
];
const SUB_BY_KEY = new Map(SUBS.map((s) => [s.key, s]));
/** Store sub-sections are shop listings too (see inListing). */
export function inStoreSub(i: CosmeticItem, key: string) {
  const s = SUB_BY_KEY.get(key);
  return s ? s.test(i, i.raw.toUpperCase()) : null;
}
const pickImage = (items: CosmeticItem[]) =>
  (items.find((i) => i.image?.startsWith("/official/") && !/web3\/k0|carepanel/.test(i.image)) ?? items.find((i) => i.image))?.image ?? null;
/** Hand-picked tile photos where the first product photo is not representative. */
const SUB_IMAGE: Record<string, string> = {
  moisturizer: "/official/cerave/cv05.jpg", women: "/official/private/p4.jpg",
  depilation: "/official/carepanel/c203.jpg", babycare: "/official/owner/johnsons-baby-shampoo-300.jpg",
};
/** The whole store, built once: groups → sub-sections with a product photo and a count. */
export const STORE = STORE_GROUPS.map((g) => ({
  key: g.key, ar: g.ar, en: g.en,
  subs: g.subs.map((k) => {
    const s = SUB_BY_KEY.get(k)!;
    const items = COSMETICS.filter((i) => s.test(i, i.raw.toUpperCase()));
    return { key: k, ar: s.ar, en: s.en, n: items.length, image: SUB_IMAGE[k] ?? pickImage(items) };
  }).filter((s) => s.n > 0),
}));
export const STORE_LABELS: Record<string, { ar: string; en: string }> = Object.fromEntries(SUBS.map((s) => [s.key, { ar: s.ar, en: s.en }]));
/** Brands with a product photo and a count, biggest first. */
export const BRAND_CARDS = BRANDS.map((b) => {
  const items = COSMETICS.filter((i) => b.re.test(i.raw.toUpperCase()));
  return { key: `b:${b.key}`, label: b.label, n: items.length, image: pickImage(items) };
}).filter((b) => b.n > 0).sort((a, b) => b.n - a.n);
