import catalog from "@/data/lattafa-catalog.json";
import zippo from "@/data/zippo-catalog.json";

/**
 * Lattafa / partner-company catalog for the shop's «لطافة» tab — from the distributor's price list
 * (PCC_PHRevised26_NEW_PRICES.xlsx, prices from 1 Aug 2026). `price` is the customer price TTC
 * (retail + 11% VAT) in USD, as the owner chose. To update prices, regenerate src/data/lattafa-catalog.json.
 */
export interface LattafaItem {
  id: string;
  brand: string;
  brandKey: string;
  name: string;
  size: string;
  code: string | null;
  barcode: string | null;
  price: number;
  isNew: boolean;
  image: string | null;
  /** ZIPPO reading glasses: the powers the customer picks from ("+1.00" … "+3.50"). */
  diopters?: string[];
}

export const LATTAFA_CATALOG = catalog as LattafaItem[];
/**
 * ZIPPO eyewear, supplied by the same company as Lattafa and sold the same way (owner, 3 Dec 2026): every model of
 * the 2026 catalogue, customer prices TTC from ZIppo_Eyewear_PL.xlsx — reading 13$, blue-light filter 17$,
 * sunglasses 33$, polarized 39$, gift box 5$. Photos cut from 2026EC-U (LR).pdf.
 */
export const ZIPPO_CATALOG = zippo as LattafaItem[];
const byId = new Map([...LATTAFA_CATALOG, ...ZIPPO_CATALOG].map((i) => [i.id, i]));

/** `id` may carry the chosen reading power: "ZIP-31Z-B1-BLK|+1.50". */
export function getLattafaItem(id: string): LattafaItem | undefined {
  const [base, power] = id.split("|");
  const it = byId.get(base);
  if (!it || !power) return it;
  if (!it.diopters?.includes(power)) return undefined;
  return { ...it, id, size: `القياس ${power}` };
}
