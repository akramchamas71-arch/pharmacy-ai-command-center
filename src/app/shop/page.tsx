"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { btn, input, resizeImage, shopFetch } from "./api";
import { LangToggle, useLang } from "./i18n";
import tips from "@/data/health-tips.json";

interface Tip { t: string; x: string; s: string; u: string; te?: string; xe?: string; se?: string }
const TIPS = tips as Tip[];
/** Index of today's tip (Beirut date), one tip per day, cycling. */
function tipIndex(offset = 0) {
  const d = new Date(Date.now() + 2 * 3600 * 1000);
  const day = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86400000) - offset;
  return ((day % TIPS.length) + TIPS.length) % TIPS.length;
}

interface Product { id: string; name: string; brand: string | null; type: string; available: boolean; price?: number | null; image?: string | null; /** from the cosmetics/goods catalog (not a medicine) */ catalog?: boolean }
interface DItem { id: string; name: string; cat: string; price: number; image: string; brand?: string; shades?: string | null; images?: string[]; inStock?: boolean }
interface CItem { id: string; name: string; type: string; price: number | null; image: string | null; available: boolean }
interface LItem { id: string; brand: string; brandKey: string; name: string; size: string; price: number; isNew: boolean; image: string | null; diopters?: string[]; code?: string | null }
type CartLine =
  | { kind: "pharmacy"; key: string; product: Product; qty: number }
  | { kind: "lattafa"; key: string; item: LItem; qty: number }
  | { kind: "deborah"; key: string; item: DItem; qty: number }
  | { kind: "clarins"; key: string; item: DItem; qty: number };
interface Me { name: string | null; phone: string; address: string | null }
type Tab = "home" | "categories" | "favorites" | "cart" | "account" | "search" | "consult" | "tips" | "pharmacy" | "cosmetics" | "lattafa" | "zippo" | "deborah" | "clarins" | "brands";

const RX = (t: string) => t === "PRESCRIPTION";
const CTRL = (t: string) => t === "CONTROLLED";
const CART_KEY = "carelink-cart-v2";
const FAV_KEY = "carelink-favs-v1";
const usd = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)}$`;

// Carelink palette (from the logo): rose-gold, charcoal, blush cream.
const C = {
  rose: "#93545F", roseDark: "#7A4450", tint: "#F6E9E7", line: "#EFE3DF", line2: "#E8DAD5",
  bg: "#FBF6F3", ink: "#3A3436", muted: "#6B6163", warm: "#8C5A4F",
};

/** Display fields for any cart line / product card. */
/** Google Analytics events (no-op until GA_MEASUREMENT_ID is set in Railway). */
function ga(event: string, params: Record<string, unknown> = {}) {
  try { (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.("event", event, params); } catch {}
}

function view(l: CartLine) {
  switch (l.kind) {
    case "pharmacy": return { img: l.product.image ?? null, brand: l.product.brand ?? "", name: l.product.name, sub: "", price: l.product.catalog || l.product.type === "COSMETIC" ? l.product.price ?? null : null }; // no medicine prices (owner, 9 Dec 2026)
    case "lattafa": return { img: l.item.image, brand: l.item.brand, name: l.item.name, sub: l.item.size, price: l.item.price as number | null };
    case "deborah": return { img: l.item.image, brand: "DEBORAH", name: l.item.name, sub: l.item.shades ?? "", price: l.item.price as number | null };
    case "clarins": return { img: l.item.image, brand: l.item.brand ?? "CLARINS", name: l.item.name, sub: l.item.shades ?? "", price: l.item.price as number | null };
  }
}

/* ---------- icons (stroke, currentColor) ---------- */
const P = {
  home: "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  heart: "M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z",
  cart: "M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20.5h.01M18 20.5h.01",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  back: "m9 6 6 6-6 6",
  close: "M6 6l12 12M18 6 6 18",
  chat: "M4 5h16v11H8l-4 4z",
  pulse: "M3 12h4l2-5 4 10 2-5h6",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  truck: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 18.5h.01M17 18.5h.01",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  tag: "M3 12V4h8l10 10-8 8zM7.5 7.5h.01",
};
function Icon({ d, size = 22, fill = "none", className = "" }: { d: string; size?: number; fill?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={d} />
    </svg>
  );
}

export default function ShopHome() {
  const router = useRouter();
  const COS_TABS: Tab[] = ["cosmetics", "lattafa", "zippo", "deborah", "clarins"];
  const { t, lang } = useLang();
  const COS_EN: Record<string, string> = { shampoo: "Shampoo", haircolor: "Hair dye", diapers: "Diapers", milk: "Baby milk", bottles: "Bottles & pacifiers", men: "Men's care", women: "Women's care", skin: "Skin care", makeup: "Makeup", perfume: "Fragrance & deo", hair: "Hair", baby: "Baby & milk", body: "Personal care", dental: "Dental", devices: "Devices & supplies", food: "Food" };
  const COS_AR: Record<string, string> = { shampoo: "الشامبو", haircolor: "صبغة الشعر", diapers: "الحفاضات", milk: "حليب الأطفال", bottles: "الرضاعات والمصّاصات", men: "العناية للرجل", women: "العناية للمرأة", skin: "العناية بالبشرة", makeup: "المكياج", perfume: "العطور ومزيلات العرق", original: "عطور أصلية", hair: "العناية بالشعر", baby: "حليب الأطفال والطفل", body: "العناية الشخصية", dental: "الأسنان", devices: "أجهزة ومستلزمات", food: "أغذية" };
  const DEB_EN: Record<string, string> = { face: "Face", eyes: "Eyes", lips: "Lips", nails: "Nails" };
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTabRaw] = useState<Tab>("home");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [favs, setFavs] = useState<CartLine[]>([]);
  const [detail, setDetail] = useState<{ line: CartLine; images?: string[]; avail?: string | null } | null>(null);
  const setTab = (k: Tab) => {
    setTabRaw(k);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    ga("page_view", { page_title: `shop:${k}`, page_location: `${location.origin}/shop/${k}` });
    if (k === "cart") ga("view_cart");
  };

  // pharmacy search
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // global search (home)
  const [gq, setGq] = useState("");
  const [gPharm, setGPharm] = useState<Product[]>([]);
  const [gCos, setGCos] = useState<CItem[]>([]);
  const [gBusy, setGBusy] = useState(false);
  const gtimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // lattafa catalog
  const [catalog, setCatalog] = useState<LItem[] | null>(null);
  const [brand, setBrand] = useState<string>("NEW");
  const [lq, setLq] = useState("");
  const [shown, setShown] = useState(40);

  // ZIPPO eyewear (sold like Lattafa)
  const [zcat, setZcat] = useState<LItem[] | null>(null);
  const [zsel, setZsel] = useState<string>("READING");
  const [zpow, setZpow] = useState<string>("+1.50");

  // consultation
  const [cText, setCText] = useState("");
  const [cImage, setCImage] = useState<string | null>(null);
  const [cBusy, setCBusy] = useState(false);
  const [cErr, setCErr] = useState<string | null>(null);

  async function sendConsult() {
    setCBusy(true);
    setCErr(null);
    try {
      await shopFetch("/api/shop/message", { body: { text: `[استشارة طبية]\n${cText.trim()}`, image: cImage ?? undefined } });
      setCText("");
      setCImage(null);
      router.push("/shop/chat");
    } catch (e) {
      setCErr(e instanceof Error ? e.message : t("تعذّر الإرسال", "Could not send"));
      setCBusy(false);
    }
  }

  // DEBORAH / CLARINS catalogs
  const [dcat, setDcat] = useState<{ key: string; label: string }[]>([]);
  const [ditems, setDitems] = useState<DItem[] | null>(null);
  const [dsel, setDsel] = useState("ALL");
  const [kitems, setKitems] = useState<DItem[] | null>(null);
  const [kcat, setKcat] = useState<{ key: string; label: string }[]>([]);
  const [ksel, setKsel] = useState("ALL");

  // drug browse (before searching)
  const [letter, setLetter] = useState("");
  const [drugs, setDrugs] = useState<Product[] | null>(null);
  const [dnext, setDnext] = useState<number | null>(null);
  const [dloading, setDloading] = useState(false);

  // cosmetics catalog
  const [cats, setCats] = useState<{ key: string; label: string }[]>([]);
  const [cbrands, setCbrands] = useState<{ key: string; label: string }[]>([]);
  // category store + brand cards (Purplle-style, owner 5 Dec 2026)
  type SSub = { key: string; ar: string; en: string; n: number; image: string | null };
  const [store, setStore] = useState<{ key: string; ar: string; en: string; subs: SSub[] }[] | null>(null);
  const [bcards, setBcards] = useState<{ key: string; label: string; n: number; image: string | null }[]>([]);
  const [bq, setBq] = useState("");
  const [homeRows, setHomeRows] = useState<Record<string, CItem[]>>({});
  const [cat, setCat] = useState("skin");
  const [cq, setCq] = useState("");
  const [citems, setCitems] = useState<CItem[] | null>(null);
  const [cnext, setCnext] = useState<number | null>(null);
  const [cloading, setCloading] = useState(false);
  const ctimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // checkout
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [rxImage, setRxImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    shopFetch<{ customer: Me }>("/api/shop/me")
      .then(({ customer }) => {
        setMe(customer);
        setName(customer.name ?? "");
        if (customer.address) {
          const [a, ...rest] = customer.address.split(" - ");
          setArea(a);
          setAddress(rest.join(" - "));
        }
      })
      .catch(() => {});
    try {
      const saved = localStorage.getItem(CART_KEY);
      if (saved) setCart(JSON.parse(saved));
      const f = localStorage.getItem(FAV_KEY);
      if (f) setFavs(JSON.parse(f));
    } catch {}
  }, []);

  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch {} }, [favs]);
  useEffect(() => { if (detail) ga("view_item", { items: [{ item_id: detail.line.key, item_name: view(detail.line).name, item_category: detail.line.kind }] }); }, [detail]);

  useEffect(() => {
    if ((tab === "lattafa" || tab === "search") && !catalog) {
      shopFetch<{ items: LItem[] }>("/api/shop/lattafa").then((d) => setCatalog(d.items)).catch(() => setCatalog([]));
    }
  }, [tab, catalog]);

  useEffect(() => {
    if ((tab === "zippo" || tab === "search") && !zcat) {
      shopFetch<{ items: LItem[] }>("/api/shop/zippo").then((d) => setZcat(d.items)).catch(() => setZcat([]));
    }
  }, [tab, zcat]);

  useEffect(() => {
    if ((tab === "deborah" || tab === "search") && !ditems) {
      shopFetch<{ categories: { key: string; label: string }[]; items: DItem[] }>("/api/shop/deborah")
        .then((d) => { setDcat(d.categories); setDitems(d.items); })
        .catch(() => setDitems([]));
    }
  }, [tab, ditems]);

  useEffect(() => {
    if ((tab === "clarins" || tab === "home" || tab === "search") && !kitems) {
      shopFetch<{ categories: { key: string; label: string }[]; items: DItem[] }>("/api/shop/clarins")
        .then((d) => { setKcat(d.categories); setKitems(d.items); })
        .catch(() => setKitems([]));
    }
  }, [tab, kitems]);

  async function loadDrugs(l: string, offset: number) {
    setDloading(true);
    try {
      const d = await shopFetch<{ products: Product[]; nextOffset: number | null }>(
        `/api/shop/products?letter=${encodeURIComponent(l)}&offset=${offset}`
      );
      setDrugs((prev) => (offset > 0 && prev ? [...prev, ...d.products] : d.products));
      setDnext(d.nextOffset);
    } catch {
      if (offset === 0) setDrugs([]);
    } finally {
      setDloading(false);
    }
  }

  useEffect(() => {
    if (tab === "pharmacy" && drugs === null) loadDrugs("", 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function loadCosmetics(c: string, term: string, offset: number) {
    setCloading(true);
    try {
      const d = await shopFetch<{ categories: { key: string; label: string }[]; brands?: { key: string; label: string }[]; items: CItem[]; nextOffset: number | null }>(
        `/api/shop/cosmetics?cat=${encodeURIComponent(c)}&q=${encodeURIComponent(term)}&offset=${offset}`
      );
      setCats(d.categories);
      if (d.brands) setCbrands(d.brands);
      setCitems((prev) => (offset > 0 && prev ? [...prev, ...d.items] : d.items));
      setCnext(d.nextOffset);
    } catch {
      if (offset === 0) setCitems([]);
    } finally {
      setCloading(false);
    }
  }

  useEffect(() => {
    if (tab === "cosmetics" && citems === null) loadCosmetics(cat, cq.trim().length >= 2 ? cq.trim() : "", 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    if ((tab === "categories" || tab === "home") && cbrands.length === 0) {
      shopFetch<{ brands?: { key: string; label: string }[]; categories: { key: string; label: string }[] }>("/api/shop/cosmetics?cat=__brands")
        .then((d) => { if (d.brands) setCbrands(d.brands); setCats(d.categories); }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  useEffect(() => {
    if ((tab === "home" || tab === "categories" || tab === "brands" || tab === "cosmetics") && !store) {
      shopFetch<{ groups: NonNullable<typeof store>; brands: typeof bcards }>("/api/shop/store")
        .then((d) => { setStore(d.groups); setBcards(d.brands); }).catch(() => setStore([]));
    }
    if (tab === "home" && Object.keys(homeRows).length === 0) {
      for (const k of ["sunscreen", "milk", "lips"]) {
        shopFetch<{ items: CItem[] }>(`/api/shop/cosmetics?cat=${k}&offset=0`)
          .then((d) => setHomeRows((r) => ({ ...r, [k]: d.items.filter((i) => i.image).slice(0, 12) }))).catch(() => {});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const subLabel = (k: string) => { for (const g of store ?? []) { const x = g.subs.find((s) => s.key === k); if (x) return lang === "en" ? x.en : x.ar; } return undefined; };
  const listingTitle = (k: string) => k.startsWith("b:") ? (bcards.find((b) => b.key === k)?.label ?? cbrands.find((b) => b.key === k)?.label ?? k.slice(2)) : (subLabel(k) ?? (lang === "en" ? COS_EN[k] : COS_AR[k]));
  function openGroup(key: string) {
    setTab("categories");
    setTimeout(() => document.getElementById(`grp-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  function openCosmetics(c: string, term = "") {
    setCat(c);
    setCq(term);
    setCitems(null);
    setTab("cosmetics");
    loadCosmetics(c, term, 0);
  }

  function onCosmeticSearch(v: string) {
    setCq(v);
    if (ctimer.current) clearTimeout(ctimer.current);
    ctimer.current = setTimeout(() => loadCosmetics(cat, v.trim().length >= 2 ? v.trim() : "", 0), 350);
  }

  function onSearch(v: string) {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    if (v.trim().length < 2) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const d = await shopFetch<{ products: Product[] }>(`/api/shop/products?q=${encodeURIComponent(v.trim())}`);
        setResults(d.products);
      } catch {} finally { setSearching(false); }
    }, 350);
  }

  function onGlobalSearch(v: string) {
    setGq(v);
    if (v.trim().length >= 1 && tab === "home") setTabRaw("search");
    if (gtimer.current) clearTimeout(gtimer.current);
    if (v.trim().length < 2) { setGPharm([]); setGCos([]); return; }
    gtimer.current = setTimeout(async () => {
      ga("search", { search_term: v.trim() });
      setGBusy(true);
      const term = v.trim();
      const [ph, co] = await Promise.all([
        shopFetch<{ products: Product[] }>(`/api/shop/products?q=${encodeURIComponent(term)}`).catch(() => ({ products: [] as Product[] })),
        shopFetch<{ items: CItem[] }>(`/api/shop/cosmetics?q=${encodeURIComponent(term)}`).catch(() => ({ items: [] as CItem[] })),
      ]);
      setGPharm(ph.products);
      setGCos(co.items);
      setGBusy(false);
    }, 350);
  }

  function addLine(line: CartLine) {
    ga("add_to_cart", { items: [{ item_id: line.key, item_name: view(line).name, item_category: line.kind }] });
    setCart((c) => {
      const ex = c.find((l) => l.key === line.key);
      return ex ? c.map((l) => (l.key === line.key ? { ...l, qty: Math.min(20, l.qty + 1) } : l)) : [...c, { ...line, qty: 1 }];
    });
  }
  function setQty(key: string, qty: number) {
    setCart((c) => (qty <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, qty: Math.min(20, qty) } : l))));
  }
  const isFav = (key: string) => favs.some((f) => f.key === key);
  function toggleFav(line: CartLine) {
    setFavs((f) => (f.some((x) => x.key === line.key) ? f.filter((x) => x.key !== line.key) : [{ ...line, qty: 1 }, ...f]));
  }

  const brands = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of catalog ?? []) if (!m.has(i.brandKey)) m.set(i.brandKey, i.brand);
    return [...m.entries()];
  }, [catalog]);

  const lattafaList = useMemo(() => {
    const term = lq.trim().toUpperCase();
    return (catalog ?? []).filter((i) => {
      if (term) return `${i.name} ${i.size} ${i.brand}`.toUpperCase().includes(term);
      if (brand === "NEW") return i.isNew;
      return brand === "ALL" || i.brandKey === brand;
    }).sort((a, b) => Number(!!b.image) - Number(!!a.image));
  }, [catalog, brand, lq]);

  // local catalogs matched by the global search
  const gLocal = useMemo(() => {
    const terms = gq.trim().toUpperCase().split(/\s+/).filter((x) => x.length >= 2);
    if (!terms.length) return [] as CartLine[];
    const hit = (s: string) => terms.every((x) => s.toUpperCase().includes(x));
    const out: CartLine[] = [];
    for (const i of kitems ?? []) if (hit(`${i.brand ?? ""} ${i.name}`)) out.push({ kind: "clarins", key: `k-${i.id}`, item: i, qty: 1 });
    for (const i of ditems ?? []) if (hit(`DEBORAH ${i.name}`)) out.push({ kind: "deborah", key: `d-${i.id}`, item: i, qty: 1 });
    for (const i of catalog ?? []) if (hit(`${i.brand} ${i.brandKey} ${i.name}`)) out.push({ kind: "lattafa", key: `l-${i.id}`, item: i, qty: 1 });
    for (const i of zcat ?? []) if (!i.diopters?.length && hit(`ZIPPO نظارة ${i.name} ${i.code ?? ""}`)) out.push({ kind: "lattafa", key: `l-${i.id}`, item: i, qty: 1 });
    return out.slice(0, 30);
  }, [gq, kitems, ditems, catalog, zcat]);

  const needsRx = cart.some((l) => l.kind === "pharmacy" && RX(l.product.type));
  const count = cart.reduce((s, l) => s + l.qty, 0);
  const pricedTotal = cart.reduce((s, l) => { const p = view(l).price; return s + (p != null ? p * l.qty : 0); }, 0);
  const unpriced = cart.some((l) => view(l).price == null);

  async function submit() {
    ga("begin_checkout", { items_count: count });
    setBusy(true);
    setError(null);
    try {
      await shopFetch("/api/shop/order", {
        body: {
          items: cart.filter((l) => l.kind === "pharmacy").map((l) => ({ productId: (l as Extract<CartLine, { kind: "pharmacy" }>).product.id, qty: l.qty })),
          lattafa: cart.filter((l) => l.kind === "lattafa").map((l) => ({ id: (l as Extract<CartLine, { kind: "lattafa" }>).item.id, qty: l.qty })),
          clarins: cart.filter((l) => l.kind === "clarins").map((l) => ({ id: (l as Extract<CartLine, { kind: "clarins" }>).item.id, qty: l.qty })),
          deborah: cart.filter((l) => l.kind === "deborah").map((l) => ({ id: (l as Extract<CartLine, { kind: "deborah" }>).item.id, qty: l.qty })),
          area, address, name: name || undefined, notes: notes || undefined,
          prescription: needsRx ? rxImage : undefined,
        },
      });
      ga("place_order", { items_count: count, lines: cart.length });
      setCart([]);
      router.push("/shop/chat");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("خطأ", "Error"));
    } finally {
      setBusy(false);
    }
  }

  /* ---------- small UI pieces ---------- */
  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-2 text-sm font-bold transition ${active ? "border-[#93545F] bg-[#93545F] text-white" : "border-[#E8DAD5] bg-[#fff] text-[#3A3436]"}`;
  const loading = <p className="py-6 text-center text-sm text-[#6B6163]">{t("جارٍ التحميل...", "Loading...")}</p>;
  const note = (s: string) => <p className="pt-2 text-center text-xs leading-relaxed text-[#6B6163]">{s}</p>;

  function Card({ line, avail = null, images }: { line: CartLine; avail?: string | null; images?: string[] }) {
    const v = view(line);
    const fav = isFav(line.key);
    const ctrl = line.kind === "pharmacy" && CTRL(line.product.type);
    return (
      <div className="relative flex flex-col rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-2.5">
        <button aria-label={fav ? t("إزالة من المفضلة", "Remove from favorites") : t("أضف إلى المفضلة", "Add to favorites")}
          onClick={() => toggleFav(line)}
          className={`absolute left-2 top-2 z-[1] flex h-9 w-9 items-center justify-center rounded-xl ${fav ? "text-[#93545F]" : "text-[#6B6163]"} bg-[#FBF6F3]`}>
          <Icon d={P.heart} size={18} fill={fav ? "currentColor" : "none"} />
        </button>
        <button onClick={() => setDetail({ line, images, avail })} className="flex aspect-square items-center justify-center rounded-xl bg-[#fff]" aria-label={v.name}>
          {v.img
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={v.img} alt={v.name} loading="lazy" className="h-full w-full object-contain" />
            : <span className="text-[#E8CFCB]"><Icon d={line.kind === "pharmacy" ? P.pulse : P.heart} size={44} /></span>}
        </button>
        <div className="mt-1.5 flex flex-1 flex-col gap-0.5">
          {v.brand && <p className="truncate text-[11px] font-extrabold tracking-wide text-[#8C5A4F]" dir="auto">{v.brand}</p>}
          <button onClick={() => setDetail({ line, images, avail })} className="line-clamp-2 min-h-[2.5rem] text-start text-[13.5px] font-bold leading-snug text-[#3A3436]" dir="auto">{v.name}</button>
          {v.sub && <p className="line-clamp-1 text-[11px] text-[#6B6163]" dir="auto">{v.sub}</p>}
          <div className="mt-auto pt-1">
            {v.price != null
              ? <p className="text-[17px] font-extrabold text-[#93545F]">{usd(v.price)}</p>
              : <p className="text-[12px] font-bold text-[#8C5A4F]">{t("السعر عند التأكيد", "Price on confirmation")}</p>}
            {avail && <p className="text-[11px] font-bold text-[#93545F]">● {avail}</p>}
          </div>
          {ctrl ? (
            <Link href="/shop/chat" className="mt-1.5 flex h-11 items-center justify-center rounded-xl border border-[#E8CFCB] text-[13px] font-extrabold text-[#93545F]">{t("تواصل مع الصيدلي", "Ask the pharmacist")}</Link>
          ) : (
            <button onClick={() => addLine(line)} className="mt-1.5 h-11 rounded-xl bg-[#93545F] text-[14px] font-extrabold text-white active:bg-[#7A4450]">{t("أضف إلى السلة", "Add to cart")}</button>
          )}
        </div>
      </div>
    );
  }

  const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-3">{children}</div>;

  const SectionTitle = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
    <div className="flex items-baseline justify-between">
      <h2 className="text-[17px] font-extrabold text-[#3A3436]">{title}</h2>
      {action && <button onClick={onAction} className="text-sm font-bold text-[#93545F]">{action}</button>}
    </div>
  );

  const BrandTile = ({ b, w = "" }: { b: { key: string; label: string; image: string | null }; w?: string }) => (
    <button onClick={() => openCosmetics(b.key)} className={`${w} flex flex-col overflow-hidden rounded-[18px] border border-[#EFE3DF] bg-[#fff] text-start`}>
      <span className="flex aspect-square w-full items-center justify-center bg-gradient-to-b from-[#F6E9E7] to-[#fff] p-2.5">
        {b.image
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={b.image} alt="" loading="lazy" className="h-full w-full object-contain" />
          : <span className="text-2xl font-extrabold text-[#B07A7E]" dir="ltr">{b.label.slice(0, 2)}</span>}
      </span>
      <span dir="ltr" className="truncate px-2 py-2 text-center text-[13px] font-extrabold tracking-wide text-[#3A3436]">{b.label}</span>
    </button>
  );

  const CosSwitcher = () => (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {([["cosmetics", t("كل التجميل والعناية", "All beauty & care")], ["clarins", "Clarins · Clinique"], ["deborah", "Deborah"], ["lattafa", t("عطور لطافة", "Lattafa perfumes")], ["zippo", t("نظارات ZIPPO", "ZIPPO eyewear")]] as const).map(([k, label]) => (
        <button key={k} onClick={() => setTab(k)} className={chip(tab === k)}>{label}</button>
      ))}
    </div>
  );

  const PageHead = ({ title, sub, back = "home" as Tab }: { title: string; sub?: string; back?: Tab }) => (
    <div className="flex items-center gap-3">
      <button onClick={() => setTab(back)} aria-label={t("رجوع", "Back")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E8DAD5] bg-[#fff] text-[#3A3436] ltr:rotate-180">
        <Icon d={P.back} size={20} />
      </button>
      <div className="min-w-0">
        <h1 className="truncate text-xl font-extrabold text-[#3A3436]">{title}</h1>
        {sub && <p className="truncate text-xs text-[#6B6163]">{sub}</p>}
      </div>
    </div>
  );

  const sections: { key: string; label: string; img: string; go: () => void }[] = [
    { key: "makeup", label: t("التجميل", "Makeup"), img: "/deborah/d01-hd.jpg", go: () => openCosmetics("makeup") },
    { key: "skin", label: t("العناية بالبشرة", "Skin care"), img: "/official/cerave/cv05.jpg", go: () => openCosmetics("skin") },
    { key: "hair", label: t("العناية بالشعر", "Hair care"), img: "/official/loreal/t48.jpg", go: () => openCosmetics("hair") },
    { key: "pharmacy", label: t("الصيدلية", "Pharmacy"), img: "/official/lrp/l11.jpg", go: () => setTab("pharmacy") },
    { key: "perfume", label: t("العطور", "Fragrances"), img: "/lattafa/LAT-5846.jpg", go: () => setTab("lattafa") },
    { key: "original", label: t("عطور أصلية", "Designer perfumes"), img: "/official/owner/mla-own-op14.jpg", go: () => openCosmetics("original") },
    { key: "eyewear", label: t("النظارات", "Eyewear"), img: "/zippo/OB21-22.jpg", go: () => setTab("zippo") },
    { key: "baby", label: t("حليب الأطفال والطفل", "Baby milk & care"), img: "/official/novalac/n00.jpg", go: () => openCosmetics("baby") },
  ];

  const BRANDS: [string, () => void][] = [
    ["CeraVe", () => openCosmetics("b:CERAVE")],
    ["La Roche-Posay", () => openCosmetics("b:LAROCHEPOSAY")],
    ["Bioderma", () => openCosmetics("b:BIODERMA")],
    ["Avène", () => openCosmetics("b:AVNE")],
    ["Vichy", () => openCosmetics("b:VICHY")],
    ["Ducray", () => openCosmetics("b:DUCRAY")],
    ["SVR", () => openCosmetics("b:SVR")],
    ["Clarins", () => { setKsel("b:CLARINS"); setTab("clarins"); }],
    ["Clinique", () => { setKsel("b:CLINIQUE"); setTab("clarins"); }],
    ["L’Oréal", () => openCosmetics("b:LORAL")],
    ["Garnier", () => openCosmetics("b:GARNIER")],
    ["Maybelline", () => openCosmetics("b:MAYBELLINE")],
    ["Deborah", () => setTab("deborah")],
    [t("لطافة", "Lattafa"), () => setTab("lattafa")],
    ["ZIPPO", () => setTab("zippo")],
    ["Novalac", () => openCosmetics("b:NOVALAC")],
    ["Optimal", () => openCosmetics("b:OPTIMAL")],
  ];

  const navItems: { k: Tab; label: string; d: string; active: boolean; badge?: number }[] = [
    { k: "home", label: t("الرئيسية", "Home"), d: P.home, active: tab === "home" || tab === "search" },
    { k: "categories", label: t("الأقسام", "Sections"), d: P.grid, active: tab === "categories" || tab === "pharmacy" || (COS_TABS.includes(tab) && !cat.startsWith("b:")) },
    { k: "brands", label: t("الماركات", "Brands"), d: P.tag, active: tab === "brands" || (tab === "cosmetics" && cat.startsWith("b:")) },
    { k: "account", label: t("حسابي", "Account"), d: P.user, active: tab === "account" || tab === "consult" || tab === "tips" },
  ];

  const searchBox = (
    <div>
      <label htmlFor="gq" className="mb-2 block text-[17px] font-extrabold">{t("عن أي منتج تبحث اليوم؟", "What are you looking for today?")}</label>
      <div className="flex h-[52px] items-center gap-2.5 rounded-2xl border-[1.5px] border-[#E8CFCB] bg-[#fff] px-4 text-[#93545F]">
        <Icon d={P.search} size={20} />
        <input id="gq" value={gq} onChange={(e) => onGlobalSearch(e.target.value)} placeholder={t("اسم المنتج، الماركة أو القسم", "Product, brand or section")}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-[15px] text-[#3A3436] outline-none placeholder:text-[#9b8f91]" />
        {gq && <button onClick={() => { setGq(""); setGPharm([]); setGCos([]); if (tab === "search") setTabRaw("home"); }} aria-label={t("مسح البحث", "Clear search")} className="text-[#6B6163]"><Icon d={P.close} size={18} /></button>}
      </div>
    </div>
  );

  const searchResults = (
              <div className="space-y-4">
                {gq.trim().length < 2 && <p className="text-sm text-[#6B6163]">{t("اكتب حرفين على الأقل…", "Type at least 2 letters…")}</p>}
                {gq.trim().length >= 2 && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {sections.filter((s) => s.label.includes(gq.trim())).map((s) => (
                        <button key={s.key} onClick={s.go} className={chip(false)}>{t("قسم", "Section")}: {s.label}</button>
                      ))}
                      {BRANDS.filter(([b]) => b.toUpperCase().includes(gq.trim().toUpperCase())).map(([b, go]) => (
                        <button key={b} onClick={go} className={chip(false)}>{t("ماركة", "Brand")}: {b}</button>
                      ))}
                    </div>
                    {gBusy && loading}
                    {!gBusy && gCos.length + gLocal.length + gPharm.length === 0 && (
                      <div className="rounded-2xl border border-[#EFE3DF] bg-[#fff] p-4 text-center text-sm leading-relaxed">
                        <p className="font-extrabold">{t("لم نجد نتائج لـ", "No results for")} «{gq.trim()}»</p>
                        <p className="mt-1 text-[#6B6163]">{t("جرّب كتابة الاسم بطريقة أخرى (بالإنكليزية مثلاً)، أو", "Try another spelling (e.g. in English), or")} <Link href="/shop/chat" className="font-bold text-[#93545F] underline">{t("اسألنا عنه", "ask us about it")}</Link>.</p>
                      </div>
                    )}
                    {(gLocal.length > 0 || gCos.length > 0) && (
                      <div className="space-y-3">
                        <SectionTitle title={t("التجميل والعناية", "Beauty & care")} />
                        <Grid>
                          {gLocal.map((l) => <Card key={l.key} line={l} />)}
                          {gCos.slice(0, 20).map((i) => <Card key={i.id} avail={t("متوفر", "Available")} line={{ kind: "pharmacy", key: `p-${i.id}`, product: { id: i.id, name: i.name, brand: null, type: i.type, available: true, price: i.price, image: i.image, catalog: true }, qty: 1 }} />)}
                        </Grid>
                      </div>
                    )}
                    {gPharm.length > 0 && (
                      <div className="space-y-3">
                        <SectionTitle title={t("الصيدلية", "Pharmacy")} />
                        <ul className="space-y-2">{gPharm.slice(0, 20).map((p) => <DrugRow key={p.id} p={p} />)}</ul>
                      </div>
                    )}
                  </>
                )}
              </div>
  );

  const clarinsLines = (kitems ?? []).map((i) => ({ kind: "clarins", key: `k-${i.id}`, item: i, qty: 1 }) as CartLine);
  const tip = TIPS[tipIndex()];

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#FBF6F3] text-[#3A3436]">
      {/* ---------- top bar ---------- */}
      <header className="sticky top-0 z-20 border-b border-[#EFE3DF] bg-[#FBF6F3]/95 px-4 pb-2 pt-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <button onClick={() => setTab("home")} className="flex items-center gap-2.5" aria-label="Carelink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.jpg" alt="" className="h-11 w-11 rounded-xl object-cover" />
            <span dir="ltr" className="text-[22px] font-bold leading-none tracking-wide" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              <span className="text-[#4A4546]">care</span><span className="text-[#B07A7E]">link</span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <LangToggle />
            <button onClick={() => setTab("favorites")} aria-label={t("المفضلة", "Favorites")} className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E8DAD5] bg-[#fff] ${tab === "favorites" ? "text-[#93545F]" : "text-[#3A3436]"}`}>
              <Icon d={P.heart} size={20} fill={tab === "favorites" ? "currentColor" : "none"} />
              {favs.length > 0 && <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#93545F]" />}
            </button>
            <button onClick={() => setTab("cart")} aria-label={t("السلة", "Cart")} className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E8DAD5] bg-[#fff] ${tab === "cart" ? "text-[#93545F]" : "text-[#3A3436]"}`}>
              <Icon d={P.cart} size={20} />
              {count > 0 && <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#93545F] px-1 text-[11px] font-bold text-white">{count}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-5 px-4 pb-36 pt-3">
        {/* ---------- HOME ---------- */}
        {(tab === "home" || tab === "search") && (
          <>
            {tab === "home" && me?.name && (
              <p className="-mb-2 text-center text-[13px] font-bold tracking-wide text-[#8C5A4F]">{t("أهلاً", "Hello")} {me.name}</p>
            )}
            {searchBox}

            {tab === "home" && store && store.length > 0 && (
              <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {[...store.map((g) => ({ key: g.key, label: lang === "en" ? g.en : g.ar, img: g.subs[0]?.image ?? null, go: () => openGroup(g.key) })),
                  { key: "pharmacy", label: t("الصيدلية", "Pharmacy"), img: "/official/lrp/l11.jpg", go: () => setTab("pharmacy") },
                  { key: "perfume", label: t("العطور", "Fragrances"), img: "/lattafa/LAT-5846.jpg", go: () => setTab("lattafa") }].map((g) => (
                  <button key={g.key} onClick={g.go} className="flex w-[72px] shrink-0 flex-col items-center gap-1.5">
                    <span className="flex h-[64px] w-[64px] items-center justify-center overflow-hidden rounded-full border-2 border-[#E8CFCB] bg-[#fff]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {g.img && <img src={g.img} alt="" className="h-[52px] w-[52px] object-contain" />}
                    </span>
                    <span className="line-clamp-2 text-center text-[11.5px] font-bold leading-tight">{g.label}</span>
                  </button>
                ))}
              </div>
            )}

            {tab === "search" && searchResults}

            {tab === "home" && (
              <>
                <button onClick={() => { setKsel("ALL"); setTab("clarins"); }} className="flex min-h-[180px] w-full overflow-hidden rounded-[22px] bg-[#F3E4DF] text-start">
                  <div className="flex flex-1 flex-col justify-center gap-2 p-5">
                    <span className="text-xs font-extrabold tracking-wide text-[#8C5A4F]">Clarins · Clinique</span>
                    <span className="text-[20px] font-extrabold leading-snug">{t("جمال فرنسي أصلي، من صيدلية تثقين بها", "Authentic French beauty, from a pharmacy you trust")}</span>
                    <span className="mt-1 self-start rounded-xl bg-[#3A3436] px-4 py-2.5 text-sm font-extrabold text-white">{t("اكتشف المجموعة", "Discover the collection")}</span>
                  </div>
                  <div className="flex w-[128px] items-center justify-center bg-[#fff]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/official/c03.jpg" alt="Clarins Skin Illusion" className="h-[120px] w-[120px] object-contain" />
                  </div>
                </button>

                <section className="space-y-3">
                  <SectionTitle title={t("الأقسام", "Sections")} action={t("الكل", "All")} onAction={() => setTab("categories")} />
                  <div className="grid grid-cols-3 gap-2.5">
                    {sections.map((s) => (
                      <button key={s.key} onClick={s.go} className="flex flex-col items-center gap-1.5 rounded-[18px] border border-[#EFE3DF] bg-[#fff] px-1.5 pb-3 pt-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.img} alt="" className="h-16 w-16 object-contain" />
                        <span className="text-center text-[13px] font-bold leading-tight">{s.label}</span>
                      </button>
                    ))}
                  </div>
                </section>

                {clarinsLines.length > 0 && (
                  <section className="space-y-3">
                    <SectionTitle title={t("وصل حديثًا", "New arrivals")} action={t("عرض الكل", "See all")} onAction={() => { setKsel("ALL"); setTab("clarins"); }} />
                    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                      {clarinsLines.filter((l) => view(l).img?.startsWith("/official/")).slice(0, 10).map((l) => (
                        <div key={l.key} className="w-[158px] shrink-0"><Card line={l} avail={t("متوفر", "Available")} images={(l as Extract<CartLine, { kind: "clarins" }>).item.images} /></div>
                      ))}
                    </div>
                  </section>
                )}

                {([["sunscreen", t("واقي الشمس", "Sunscreen")], ["milk", t("حليب الأطفال", "Baby milk")], ["lips", t("للشفاه", "For lips")]] as const).map(([k, title]) => (homeRows[k]?.length ?? 0) > 0 && (
                  <section key={k} className="space-y-3">
                    <SectionTitle title={title} action={t("عرض الكل", "See all")} onAction={() => openCosmetics(k)} />
                    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                      {homeRows[k].map((i) => (
                        <div key={i.id} className="w-[158px] shrink-0"><Card avail={t("متوفر", "Available")} line={{ kind: "pharmacy", key: `p-${i.id}`, product: { id: i.id, name: i.name, brand: null, type: i.type, available: true, price: i.price, image: i.image, catalog: true }, qty: 1 }} /></div>
                      ))}
                    </div>
                  </section>
                ))}

                {bcards.length > 0 && (
                  <section className="space-y-3">
                    <SectionTitle title={t("ماركات مختارة", "Brands in focus")} action={t("كل الماركات", "All brands")} onAction={() => setTab("brands")} />
                    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                      {bcards.filter((b) => b.image).slice(0, 12).map((b) => <BrandTile key={b.key} b={b} w="w-[118px] shrink-0" />)}
                    </div>
                  </section>
                )}

                <section className="space-y-3">
                  <SectionTitle title={t("تسوّق حسب العلامة التجارية", "Shop by brand")} />
                  <div className="flex flex-wrap gap-2">
                    {BRANDS.map(([b, go]) => <button key={b} onClick={go} className={chip(false)}>{b}</button>)}
                  </div>
                </section>

                <section className="grid grid-cols-1 gap-3">
                  <button onClick={() => setTab("consult")} className="flex items-center gap-3 rounded-[18px] bg-[#F6E9E7] p-4 text-start">
                    <span className="text-[#93545F]"><Icon d={P.pulse} size={32} /></span>
                    <span className="flex-1">
                      <span className="block text-[15px] font-extrabold">{t("استشارة صيدلي مجانية", "Free pharmacist consultation")}</span>
                      <span className="block text-[13px] text-[#4E4547]">{t("اسأل عن دوائك أو منتجك، ونرد عليك", "Ask about your medicine or product — we reply")}</span>
                    </span>
                    <span className="rounded-xl bg-[#93545F] px-3.5 py-2 text-sm font-extrabold text-white">{t("اسأل", "Ask")}</span>
                  </button>
                  <button onClick={() => setTab("tips")} className="flex items-start gap-3 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4 text-start">
                    <span className="text-[#8C5A4F]"><Icon d={P.bulb} size={28} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-extrabold text-[#8C5A4F]">{t("معلومة اليوم", "Today's tip")}</span>
                      <span className="block text-[14px] font-extrabold">{lang === "en" ? tip.te : tip.t}</span>
                      <span className="line-clamp-2 block text-[13px] text-[#4E4547]">{lang === "en" ? tip.xe : tip.x}</span>
                    </span>
                  </button>
                </section>

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/promo-delivery.jpg" alt={t("Carelink — طلبك يوصل إلى باب بيتك", "Carelink — delivered to your door")} className="block w-full rounded-[22px]" />
              </>
            )}
          </>
        )}

        {/* ---------- CATEGORIES (category store) ---------- */}
        {tab === "categories" && (
          <div className="space-y-5">
            {searchBox}
            {gq.trim().length > 0 ? searchResults : <>
            <h1 className="text-xl font-extrabold">{t("متجر الأقسام", "Category store")}</h1>
            {store === null && loading}
            {store && (
              <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
                {store.map((g) => (
                  <button key={g.key} onClick={() => document.getElementById(`grp-${g.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                    className="flex w-[104px] shrink-0 flex-col overflow-hidden rounded-[16px] border border-[#EFE3DF] bg-[#fff]">
                    <span className="flex h-[96px] w-full items-center justify-center bg-[#F3E4DF] p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {g.subs[0]?.image && <img src={g.subs[0].image} alt="" className="h-full w-full object-contain" />}
                    </span>
                    <span className="line-clamp-2 px-1.5 py-2 text-center text-[12.5px] font-extrabold leading-tight">{lang === "en" ? g.en : g.ar}</span>
                  </button>
                ))}
              </div>
            )}

            {(store ?? []).map((g, gi) => (
              <section key={g.key} id={`grp-${g.key}`} className="-mx-4 scroll-mt-24 overflow-hidden"
                style={{ background: ["linear-gradient(180deg,#F3E4DF 0%,#FBF6F3 100%)", "linear-gradient(180deg,#EFE1E6 0%,#FBF6F3 100%)", "linear-gradient(180deg,#F1E6DC 0%,#FBF6F3 100%)"][gi % 3] }}>
                <h2 className="px-5 pb-3 pt-5 text-end text-[24px] font-extrabold uppercase tracking-[0.12em] text-[#93545F]">{lang === "en" ? g.en : g.ar}</h2>
                <div className="flex gap-3 overflow-x-auto px-4 pb-5">
                  {g.subs.map((s) => (
                    <button key={s.key} onClick={() => openCosmetics(s.key)} className="flex w-[122px] shrink-0 flex-col items-center gap-2">
                      <span className="flex h-[132px] w-[122px] items-center justify-center rounded-[20px] bg-[#fff] p-3 shadow-[0_6px_18px_rgba(147,84,95,0.12)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {s.image && <img src={s.image} alt="" loading="lazy" className="h-full w-full object-contain" />}
                      </span>
                      <span className="text-center text-[13px] font-extrabold uppercase leading-tight tracking-wide">{lang === "en" ? s.en : s.ar}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}

            <section className="-mx-4 overflow-hidden" style={{ background: "linear-gradient(180deg,#EDE3DE 0%,#FBF6F3 100%)" }}>
              <h2 className="px-5 pb-3 pt-5 text-end text-[24px] font-extrabold tracking-[0.12em] text-[#93545F]">{t("متاجر خاصة", "Special shops")}</h2>
              <div className="flex gap-3 overflow-x-auto px-4 pb-5">
                {[
                  { key: "pharmacy", label: t("الصيدلية", "Pharmacy"), img: "/official/lrp/l11.jpg", go: () => setTab("pharmacy") },
                  { key: "lattafa", label: t("عطور لطافة", "Lattafa perfumes"), img: "/lattafa/LAT-5846.jpg", go: () => setTab("lattafa") },
                  { key: "clarins", label: "Clarins · Clinique", img: "/official/q02.jpg", go: () => { setKsel("ALL"); setTab("clarins"); } },
                  { key: "deborah", label: "Deborah", img: "/deborah/d01-hd.jpg", go: () => setTab("deborah") },
                  { key: "zippo", label: t("نظارات ZIPPO", "ZIPPO eyewear"), img: "/zippo/OB21-22.jpg", go: () => setTab("zippo") },
                ].map((s) => (
                  <button key={s.key} onClick={s.go} className="flex w-[122px] shrink-0 flex-col items-center gap-2">
                    <span className="flex h-[132px] w-[122px] items-center justify-center rounded-[20px] bg-[#fff] p-3 shadow-[0_6px_18px_rgba(147,84,95,0.12)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.img} alt="" loading="lazy" className="h-full w-full object-contain" />
                    </span>
                    <span className="text-center text-[13px] font-extrabold leading-tight">{s.label}</span>
                  </button>
                ))}
              </div>
            </section>
            </>}
          </div>
        )}

        {/* ---------- BRANDS ---------- */}
        {tab === "brands" && (
          <div className="space-y-4">
            <h1 className="text-xl font-extrabold">{t("كل الماركات", "All brands")}</h1>
            <div className="flex h-12 items-center gap-2.5 rounded-2xl border-[1.5px] border-[#E8CFCB] bg-[#fff] px-3.5 text-[#93545F]">
              <Icon d={P.search} size={18} />
              <input aria-label={t("ابحث عن ماركة", "Search for brands")} className="h-full min-w-0 flex-1 border-0 bg-transparent text-[15px] text-[#3A3436] outline-none" placeholder={t("ابحث عن ماركة", "Search for brands")} value={bq} onChange={(e) => setBq(e.target.value)} />
            </div>
            {!bq.trim() && (
              <section className="space-y-3">
                <SectionTitle title={t("متاجر الماركات", "Brand stores")} />
                <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                  {[
                    { label: "Clarins", img: "/official/q02.jpg", go: () => { setKsel("b:CLARINS"); setTab("clarins"); } },
                    { label: "Clinique", img: "/official/c03.jpg", go: () => { setKsel("b:CLINIQUE"); setTab("clarins"); } },
                    { label: "Deborah", img: "/deborah/d01-hd.jpg", go: () => setTab("deborah") },
                    { label: "Lattafa", img: "/lattafa/LAT-5846.jpg", go: () => setTab("lattafa") },
                    { label: "ZIPPO", img: "/zippo/OB21-22.jpg", go: () => setTab("zippo") },
                  ].map((s) => (
                    <button key={s.label} onClick={s.go} className="flex w-[150px] shrink-0 flex-col overflow-hidden rounded-[18px] border border-[#EFE3DF] bg-[#fff]">
                      <span className="flex h-[170px] w-full items-center justify-center bg-gradient-to-b from-[#F3E4DF] to-[#fff] p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.img} alt="" className="h-full w-full object-contain" />
                      </span>
                      <span dir="ltr" className="py-2.5 text-center text-[16px] font-extrabold tracking-[0.15em] text-[#3A3436]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{s.label.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className="space-y-3">
              {!bq.trim() && <SectionTitle title={t("ماركت كارلينك", "CareLink Market")} />}
              {store === null && loading}
              <div className="grid grid-cols-3 gap-2.5">
                {bcards.filter((b) => !bq.trim() || b.label.toUpperCase().includes(bq.trim().toUpperCase())).map((b) => <BrandTile key={b.key} b={b} />)}
              </div>
              {bq.trim() && bcards.every((b) => !b.label.toUpperCase().includes(bq.trim().toUpperCase())) && (
                <p className="rounded-2xl border border-[#EFE3DF] bg-[#fff] p-4 text-center text-sm">{t("لم نجد هذه الماركة. جرّب البحث العام في الرئيسية.", "Brand not found. Try the main search on Home.")}</p>
              )}
            </section>
          </div>
        )}

        {/* ---------- PHARMACY ---------- */}
        {tab === "pharmacy" && (
          <div className="space-y-3">
            <PageHead title={t("الصيدلية", "Pharmacy")} sub={t("ابحث بالاسم — الأدوية بوصفة تحتاج صورة الوصفة", "Search by name — prescription medicines need a photo of the prescription")} back="categories" />
            <input className={input} placeholder={t("ابحث في الصيدلية بالاسم...", "Search the pharmacy by name...")} value={q} onChange={(e) => onSearch(e.target.value)} />
            {searching && loading}
            {!searching && q.trim().length >= 2 && results.length === 0 && (
              <p className="rounded-2xl border border-[#EFE3DF] bg-[#fff] p-4 text-center text-sm text-[#4E4547]">
                {t("لم نجده في الصيدلية. للكريمات والعناية جرّب قسم التجميل والعناية، أو", "Not found in the pharmacy. For creams and care try Beauty & care, or")} <Link href="/shop/chat" className="font-bold text-[#93545F] underline">{t("اكتب لنا اسمه", "write us its name")}</Link> {t("ونبحث لك عنه.", "and we will look for it.")}
              </p>
            )}
            {q.trim().length < 2 && (
              <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" dir="ltr">
                {["", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((l) => (
                  <button key={l || "all"} className={`${chip(letter === l)} min-w-10 px-2.5`} onClick={() => { setLetter(l); setDrugs(null); loadDrugs(l, 0); }}>{l || t("الكل", "All")}</button>
                ))}
              </div>
            )}
            {q.trim().length < 2 && drugs === null && loading}
            <ul className="space-y-2">
              {(q.trim().length >= 2 ? results : drugs ?? []).map((p) => <DrugRow key={p.id} p={p} />)}
            </ul>
            {q.trim().length < 2 && dnext !== null && drugs && drugs.length > 0 && (
              <button className={`${btn} w-full border border-[#E8DAD5] bg-[#fff] text-[#3A3436]`} disabled={dloading} onClick={() => loadDrugs(letter, dnext)}>{dloading ? "..." : t("عرض المزيد", "Show more")}</button>
            )}
            {note(t("نؤكد التوفر مع الصيدلية قبل التوصيل.", "We confirm availability with the pharmacy before delivery."))}
          </div>
        )}

        {/* ---------- COSMETICS ---------- */}
        {tab === "cosmetics" && (
          <div className="space-y-3">
            <PageHead title={cq.trim().length >= 2 ? `${t("نتائج", "Results")}: ${cq.trim()}` : listingTitle(cat) ?? t("التجميل والعناية", "Beauty & care")} back={cat.startsWith("b:") ? "brands" : "categories"} />
            <div className="flex h-12 items-center gap-2.5 rounded-2xl border-[1.5px] border-[#E8CFCB] bg-[#fff] px-3.5 text-[#93545F]">
              <Icon d={P.search} size={18} />
              <input aria-label={t("ابحث في القسم", "Search this section")} className="h-full min-w-0 flex-1 border-0 bg-transparent text-[15px] text-[#3A3436] outline-none" placeholder={t("ابحث: Avène، La Roche، شامبو، SPF...", "Search: Avène, La Roche, shampoo, SPF...")} value={cq} onChange={(e) => onCosmeticSearch(e.target.value)} />
            </div>
            {cq.trim().length >= 2 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-[#6B6163]">{t("البحث المختار:", "Active search:")}</span>
                <button onClick={() => onCosmeticSearch("")} className="rounded-full bg-[#F6E9E7] px-3 py-1.5 text-[13px] font-bold text-[#93545F]" aria-label={t("إزالة البحث", "Remove search")}>{cq.trim()} ✕</button>
              </div>
            )}
            {false && cq.trim().length < 2 && (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {cats.map((c) => (
                  <button key={c.key} className={chip(cat === c.key)} onClick={() => { setCat(c.key); setCitems(null); loadCosmetics(c.key, "", 0); }}>{lang === "en" ? COS_EN[c.key] ?? c.label : COS_AR[c.key] ?? c.label}</button>
                ))}
              </div>
            )}
            {false && cq.trim().length < 2 && cbrands.length > 0 && (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" dir="ltr">
                {cbrands.map((b) => (
                  <button key={b.key} className={chip(cat === b.key)} onClick={() => { setCat(b.key); setCitems(null); loadCosmetics(b.key, "", 0); }}>{b.label}</button>
                ))}
              </div>
            )}
            {citems === null && loading}
            {citems && citems.length === 0 && !cloading && (
              <div className="rounded-2xl border border-[#EFE3DF] bg-[#fff] p-4 text-center text-sm">
                <p className="font-extrabold">{t("لا نتائج", "No results")}</p>
                <p className="mt-1 text-[#6B6163]">{t("عدّل البحث أو", "Change the search or")} <Link href="/shop/chat" className="font-bold text-[#93545F] underline">{t("اسألنا عن المنتج", "ask us about the product")}</Link>.</p>
              </div>
            )}
            <Grid>
              {(citems ?? []).map((i) => (
                <Card key={i.id} avail={t("متوفر", "Available")} line={{ kind: "pharmacy", key: `p-${i.id}`, product: { id: i.id, name: i.name, brand: null, type: i.type, available: true, price: i.price, image: i.image, catalog: true }, qty: 1 }} />
              ))}
            </Grid>
            {cnext !== null && citems && citems.length > 0 && (
              <button className={`${btn} w-full border border-[#E8DAD5] bg-[#fff] text-[#3A3436]`} disabled={cloading}
                onClick={() => loadCosmetics(cat, cq.trim().length >= 2 ? cq.trim() : "", cnext)}>{cloading ? "..." : t("عرض المزيد", "Show more")}</button>
            )}
            {note(t("نؤكد السعر والتوفر قبل التوصيل.", "We confirm price and availability before delivery."))}
            <p className="text-center text-[10px] text-[#9b8f91]">{t("بعض صور المنتجات توضيحية من", "Some product photos are illustrative, from")} <a className="underline" href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">Open Beauty Facts</a> (CC BY-SA)</p>
          </div>
        )}

        {/* ---------- DEBORAH ---------- */}
        {tab === "deborah" && (
          <div className="space-y-3">
            <PageHead title="Deborah Milano" sub={t("مستحضرات تجميل إيطالية", "Italian makeup")} back="categories" />
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              <button className={chip(dsel === "ALL")} onClick={() => setDsel("ALL")}>{t("الكل", "All")}</button>
              {dcat.map((c) => (
                <button key={c.key} className={chip(dsel === c.key)} onClick={() => setDsel(c.key)}>{lang === "en" ? DEB_EN[c.key] ?? c.label : c.label}</button>
              ))}
            </div>
            {ditems === null && loading}
            <Grid>
              {(ditems ?? []).filter((i) => dsel === "ALL" || i.cat === dsel).map((i) => (
                <Card key={i.id} avail={i.inStock === false ? null : t("متوفر", "Available")} line={{ kind: "deborah", key: `d-${i.id}`, item: i, qty: 1 }} images={i.images} />
              ))}
            </Grid>
            {note(t("الألوان والدرجات حسب المتوفر — اذكر اللون المطلوب في الملاحظات. نؤكد التوفر قبل التوصيل.", "Colors and shades as available — write the shade you want in the notes. We confirm availability before delivery."))}
          </div>
        )}

        {/* ---------- CLARINS / CLINIQUE ---------- */}
        {tab === "clarins" && (
          <div className="space-y-3">
            <PageHead title="Clarins · Clinique" sub={t("مستحضرات فرنسية أصلية", "Authentic French beauty")} back="categories" />
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              <button className={chip(ksel === "ALL")} onClick={() => setKsel("ALL")}>{t("الكل", "All")}</button>
              <button className={chip(ksel === "b:CLARINS")} onClick={() => setKsel("b:CLARINS")}>Clarins</button>
              <button className={chip(ksel === "b:CLINIQUE")} onClick={() => setKsel("b:CLINIQUE")}>Clinique</button>
              {kcat.map((c) => (
                <button key={c.key} className={chip(ksel === c.key)} onClick={() => setKsel(c.key)}>{lang === "en" ? ({ face: "Face", eyes: "Eyes", lips: "Lips", cleanse: "Cleanse", treat: "Treat" } as Record<string, string>)[c.key] ?? c.label : c.label}</button>
              ))}
            </div>
            {kitems === null && loading}
            <Grid>
              {(kitems ?? []).filter((i) => ksel === "ALL" || (ksel.startsWith("b:") ? i.brand === ksel.slice(2) : i.cat === ksel)).map((i) => (
                <Card key={i.id} avail={t("متوفر", "Available")} line={{ kind: "clarins", key: `k-${i.id}`, item: i, qty: 1 }} images={i.images} />
              ))}
            </Grid>
            {note(t("الدرجات حسب المتوفر في الصيدلية — اختاري الدرجة واكتبيها في الملاحظات (مثل 105N أو 03). نؤكد التوفر قبل التوصيل.", "Shades as available — write the shade you want (e.g. 105N or 03) in the notes. We confirm availability before delivery."))}
          </div>
        )}

        {/* ---------- LATTAFA ---------- */}
        {tab === "lattafa" && (
          <div className="space-y-3">
            <PageHead title={t("العطور — لطافة", "Fragrances — Lattafa")} back="categories" />
            <input className={input} placeholder={t("ابحث عن عطر: Yara، Asad، Khamrah...", "Search a perfume: Yara, Asad, Khamrah...")} value={lq} onChange={(e) => { setLq(e.target.value); setShown(40); }} />
            {!lq && (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                <button className={chip(brand === "NEW")} onClick={() => { setBrand("NEW"); setShown(40); }}>{t("وصل حديثًا", "New arrivals")}</button>
                <button className={chip(brand === "ALL")} onClick={() => { setBrand("ALL"); setShown(40); }}>{t("الكل", "All")}</button>
                {brands.map(([k, label]) => (
                  <button key={k} className={chip(brand === k)} onClick={() => { setBrand(k); setShown(40); }}>{label}</button>
                ))}
              </div>
            )}
            {catalog === null && loading}
            {catalog && lattafaList.length === 0 && <p className="text-center text-sm text-[#6B6163]">{t("لا نتائج.", "No results.")}</p>}
            <Grid>
              {lattafaList.slice(0, shown).map((i) => <Card key={i.id} line={{ kind: "lattafa", key: `l-${i.id}`, item: i, qty: 1 }} />)}
            </Grid>
            {lattafaList.length > shown && (
              <button className={`${btn} w-full border border-[#E8DAD5] bg-[#fff] text-[#3A3436]`} onClick={() => setShown((s) => s + 40)}>{t("عرض المزيد", "Show more")} ({lattafaList.length - shown})</button>
            )}
            {note(t("الأسعار بالدولار شاملة الضريبة. نؤكد التوفر مع الشركة قبل التوصيل.", "Prices in USD including VAT. We confirm availability before delivery."))}
          </div>
        )}

        {/* ---------- ZIPPO EYEWEAR ---------- */}
        {tab === "zippo" && (() => {
          const cats: [string, string][] = [["READING", t("نظارات قراءة", "Reading")], ["BLUE", t("فلتر الضوء الأزرق", "Blue light")], ["SUN", t("نظارات شمسية", "Sunglasses")], ["POLAR", "Polarized"], ["GIFT", t("علبة هدية", "Gift box")]];
          const list = (zcat ?? []).filter((i) => i.brandKey === zsel);
          const powers = ["+1.00", "+1.50", "+2.00", "+2.50", "+3.00", "+3.50"];
          const withPower = (i: LItem): LItem => (i.diopters?.length ? { ...i, id: `${i.id}|${zpow}`, size: `${t("القياس", "Power")} ${zpow}` } : i);
          return (
            <div className="space-y-3">
              <PageHead title={t("نظارات ZIPPO", "ZIPPO eyewear")} sub={t("قراءة · فلتر أزرق · شمسية · Polarized", "Reading · Blue light · Sun · Polarized")} back="categories" />
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {cats.map(([k, label]) => <button key={k} className={chip(zsel === k)} onClick={() => { setZsel(k); setShown(40); }}>{label}</button>)}
              </div>
              {(zsel === "READING" || zsel === "BLUE") && (
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[#3A3436]">{t("اختر قياس النظارة", "Choose the power")}</p>
                  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                    {powers.map((pw) => <button key={pw} dir="ltr" className={chip(zpow === pw)} onClick={() => setZpow(pw)}>{pw}</button>)}
                  </div>
                </div>
              )}
              {zcat === null && loading}
              <Grid>
                {list.slice(0, shown).map((i) => { const it = withPower(i); return <Card key={it.id} line={{ kind: "lattafa", key: `l-${it.id}`, item: it, qty: 1 }} />; })}
              </Grid>
              {list.length > shown && (
                <button className={`${btn} w-full border border-[#E8DAD5] bg-[#fff] text-[#3A3436]`} onClick={() => setShown((s) => s + 40)}>{t("عرض المزيد", "Show more")} ({list.length - shown})</button>
              )}
              {note(t("نظارات القراءة مع حافظة، والشمسية مع حافظة OPA. علبة الهدية اختيارية (+5$). الأسعار بالدولار شاملة الضريبة، ونؤكد التوفر مع الشركة قبل التوصيل.", "Reading glasses come with a pouch, sunglasses with an OPA case. Gift box optional (+5$). Prices in USD incl. VAT; availability confirmed before delivery."))}
            </div>
          );
        })()}

        {/* ---------- FAVORITES ---------- */}
        {tab === "favorites" && (
          <div className="space-y-3">
            <h1 className="text-xl font-extrabold">{t("المفضلة", "Favorites")}</h1>
            {favs.length === 0 ? (
              <div className="rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-6 text-center">
                <span className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#F6E9E7] text-[#93545F]"><Icon d={P.heart} size={26} /></span>
                <p className="font-extrabold">{t("لا منتجات في المفضلة بعد", "No favorites yet")}</p>
                <p className="mt-1 text-sm text-[#6B6163]">{t("اضغطي على القلب فوق أي منتج لحفظه هنا.", "Tap the heart on any product to save it here.")}</p>
                <button onClick={() => setTab("home")} className="mt-3 rounded-xl bg-[#93545F] px-4 py-2.5 text-sm font-extrabold text-white">{t("تصفّحي المنتجات", "Browse products")}</button>
              </div>
            ) : (
              <Grid>{favs.map((l) => <Card key={l.key} line={l} />)}</Grid>
            )}
          </div>
        )}

        {/* ---------- CART + CHECKOUT ---------- */}
        {tab === "cart" && (
          <div className="space-y-4">
            <h1 className="text-xl font-extrabold">{t("السلة", "Cart")} <span className="text-sm font-bold text-[#6B6163]">({count})</span></h1>
            {cart.length === 0 ? (
              <div className="rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-6 text-center">
                <span className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#F6E9E7] text-[#93545F]"><Icon d={P.cart} size={26} /></span>
                <p className="font-extrabold">{t("سلتك فارغة", "Your cart is empty")}</p>
                <p className="mt-1 text-sm text-[#6B6163]">{t("أضيفي منتجات من الأقسام أو ابحثي عن منتج.", "Add products from the sections or search for one.")}</p>
                <button onClick={() => setTab("home")} className="mt-3 rounded-xl bg-[#93545F] px-4 py-2.5 text-sm font-extrabold text-white">{t("ابدئي التسوّق", "Start shopping")}</button>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {cart.map((l) => {
                    const v = view(l);
                    return (
                      <div key={l.key} className="flex gap-3 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-2.5">
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[#FBF6F3]">
                          {v.img
                            // eslint-disable-next-line @next/next/no-img-element
                            ? <img src={v.img} alt="" className="max-h-[74px] max-w-[74px] object-contain" />
                            : <span className="text-[#E8CFCB]"><Icon d={P.pulse} size={30} /></span>}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col">
                          {v.brand && <p className="truncate text-[11px] font-extrabold text-[#8C5A4F]">{v.brand}</p>}
                          <p className="line-clamp-2 text-[13.5px] font-bold leading-snug" dir="auto">{v.name}</p>
                          {v.sub && <p className="truncate text-[11px] text-[#6B6163]" dir="auto">{v.sub}</p>}
                          {l.kind === "pharmacy" && RX(l.product.type) && <p className="text-[11px] font-bold text-[#8C5A4F]">{t("بوصفة طبية", "Prescription")}</p>}
                          <div className="mt-auto flex items-center justify-between pt-1">
                            <div className="flex items-center rounded-xl border border-[#E8DAD5]">
                              <button className="flex h-10 w-10 items-center justify-center text-[#93545F]" aria-label={t("زيادة الكمية", "Increase")} onClick={() => setQty(l.key, l.qty + 1)}><Icon d={P.plus} size={18} /></button>
                              <span className="min-w-6 text-center font-extrabold">{l.qty}</span>
                              <button className="flex h-10 w-10 items-center justify-center text-[#93545F]" aria-label={l.qty === 1 ? t("حذف", "Remove") : t("إنقاص الكمية", "Decrease")} onClick={() => setQty(l.key, l.qty - 1)}><Icon d={P.minus} size={18} /></button>
                            </div>
                            {v.price != null
                              ? <span className="text-[16px] font-extrabold text-[#93545F]">{usd(v.price * l.qty)}</span>
                              : <span className="text-[11px] font-bold text-[#8C5A4F]">{t("السعر عند التأكيد", "Price on confirmation")}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <section className="space-y-3 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4">
                  <h2 className="text-base font-extrabold">{t("التوصيل", "Delivery")}</h2>
                  <label className="block space-y-1.5 text-sm font-bold">{t("الاسم", "Name")}<input className={input} value={name} onChange={(e) => setName(e.target.value)} /></label>
                  <label className="block space-y-1.5 text-sm font-bold">{t("المنطقة", "Area")}<input className={input} placeholder={t("مثال: بعلبك، زحلة، الضاحية، بيروت", "e.g. Baalbek, Zahle, Dahieh, Beirut")} value={area} onChange={(e) => setArea(e.target.value)} /></label>
                  <label className="block space-y-1.5 text-sm font-bold">{t("العنوان بالتفصيل", "Full address")}<textarea className={input} rows={2} placeholder={t("الشارع، البناية، الطابق، علامة مميزة", "Street, building, floor, landmark")} value={address} onChange={(e) => setAddress(e.target.value)} /></label>
                  <label className="block space-y-1.5 text-sm font-bold">{t("ملاحظات (اختياري)", "Notes (optional)")}<textarea className={input} rows={2} placeholder={t("مثل الدرجة أو اللون المطلوب", "e.g. the shade or color you want")} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
                  {needsRx && (
                    <div className="rounded-2xl border border-[#E8CFCB] bg-[#F6E9E7] p-3">
                      <p className="mb-2 text-sm font-bold">{t("طلبك فيه دواء بوصفة طبية — صوّر الوصفة:", "Your order has a prescription medicine — take a photo of the prescription:")}</p>
                      <input type="file" accept="image/*" capture="environment" onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setRxImage(await resizeImage(f).catch(() => null));
                      }} />
                      {rxImage && <p className="mt-2 text-xs font-bold text-[#93545F]">{t("✓ تم إرفاق الوصفة", "✓ Prescription attached")}</p>}
                      <Link href="/shop/chat" className="mt-2 block text-xs font-bold text-[#93545F] underline">{t("تواصل مع الصيدلي", "Contact the pharmacist")}</Link>
                    </div>
                  )}
                </section>

                <section className="space-y-2.5 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4 text-[15px]">
                  {pricedTotal > 0 && <div className="flex justify-between"><span>{t("مجموع الأصناف المسعّرة", "Priced items")}</span><b>{usd(pricedTotal)}</b></div>}
                  {unpriced && <div className="flex justify-between gap-2"><span>{t("أصناف أخرى", "Other items")}</span><span className="font-bold text-[#8C5A4F]">{t("السعر عند التأكيد", "Price on confirmation")}</span></div>}
                  <div className="flex justify-between"><span>{t("التوصيل", "Delivery")}</span><span className="font-bold text-[#8C5A4F]">{t("يُبلَّغ عند التأكيد", "Confirmed with you")}</span></div>
                  <p className="border-t border-[#EFE3DF] pt-2 text-[13px] leading-relaxed text-[#6B6163]">{t("نؤكد التوفر والسعر وكلفة التوصيل معك قبل الإرسال، ويصلك الرد في «طلباتي».", "We confirm availability, price and delivery cost with you before sending; the reply reaches you in «My orders».")}</p>
                </section>
                {error && <p className="rounded-2xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
              </>
            )}
          </div>
        )}

        {/* ---------- ACCOUNT ---------- */}
        {tab === "account" && (
          <div className="space-y-3">
            <h1 className="text-xl font-extrabold">{t("حسابي", "My account")}</h1>
            <div className="flex items-center gap-3 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F6E9E7] text-[#93545F]"><Icon d={P.user} size={24} /></span>
              <div className="min-w-0">
                <p className="truncate font-extrabold">{me?.name || t("زبون Carelink", "Carelink customer")}</p>
                <p className="text-sm text-[#6B6163]" dir="ltr">{me?.phone ?? ""}</p>
              </div>
            </div>
            {([
              [P.bell, t("الإشعارات", "Notifications"), () => router.push("/shop/chat")],
              [P.chat, t("طلباتي ومحادثتي", "My orders & chat"), () => router.push("/shop/chat")],
              [P.pulse, t("استشارة مجانية", "Free consultation"), () => setTab("consult")],
              [P.bulb, t("معلومة صحية كل يوم", "A health tip every day"), () => setTab("tips")],
              [P.heart, t("المفضلة", "Favorites"), () => setTab("favorites")],
            ] as const).map(([d, label, go]) => (
              <button key={label} onClick={go} className="flex w-full items-center gap-3 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4 text-start">
                <span className="text-[#93545F]"><Icon d={d} size={22} /></span>
                <span className="flex-1 font-bold">{label}</span>
                <span className="text-[#6B6163] rtl:rotate-180"><Icon d={P.back} size={18} /></span>
              </button>
            ))}
            <div className="flex items-center justify-between rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4">
              <span className="font-bold">{t("اللغة", "Language")}</span><LangToggle />
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-1 text-xs">
              <a href="/privacy" className="font-bold text-[#93545F] underline">{t("سياسة الخصوصية", "Privacy policy")}</a>
              <a href="/delete-account" className="font-bold text-[#93545F] underline">{t("حذف حسابي وبياناتي", "Delete my account & data")}</a>
            </div>
            <p className="text-center text-[11px] leading-relaxed text-[#6B6163]">{t("المعلومات في التطبيق عامة ولا تغني عن استشارة الطبيب أو الصيدلي. الأدوية التي تحتاج وصفة لا تُصرف إلا بعد التحقق من الوصفة.", "Information in the app is general and does not replace a doctor or pharmacist. Prescription medicines are dispensed only after the prescription is checked.")}</p>
          </div>
        )}

        {/* ---------- TIPS ---------- */}
        {tab === "tips" && (
          <div className="space-y-3">
            <PageHead title={t("معلومة صحية كل يوم", "A health tip every day")} back="account" />
            {[0, 1, 2, 3, 4, 5, 6].map((o) => {
              const tp = TIPS[tipIndex(o)];
              return (
                <div key={o} className={`rounded-[18px] border bg-[#fff] p-4 ${o === 0 ? "border-[#E8CFCB]" : "border-[#EFE3DF]"}`}>
                  <p className="text-xs font-extrabold text-[#8C5A4F]">{o === 0 ? t("معلومة اليوم", "Today's tip") : o === 1 ? t("أمس", "Yesterday") : t(`قبل ${o} أيام`, `${o} days ago`)}</p>
                  <p className={`mt-1 font-extrabold ${o === 0 ? "text-lg" : ""}`}>{lang === "en" ? tp.te : tp.t}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#4E4547]">{lang === "en" ? tp.xe : tp.x}</p>
                  <a href={tp.u} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-[#93545F] underline">{t("المصدر", "Source")}: {lang === "en" ? tp.se ?? tp.s : tp.s} ↗</a>
                </div>
              );
            })}
            <p className="text-center text-xs text-[#6B6163]">{t("معلومات عامة للتوعية لا تغني عن استشارة الطبيب. عندك سؤال؟", "General awareness information, not a substitute for a doctor. Have a question?")} <button className="font-bold text-[#93545F] underline" onClick={() => setTab("consult")}>{t("اسألي في الاستشارة المجانية", "Ask in the free consultation")}</button></p>
          </div>
        )}

        {/* ---------- CONSULT ---------- */}
        {tab === "consult" && (
          <div className="space-y-3">
            <PageHead title={t("استشارة مجانية", "Free consultation")} back="home" />
            <div className="rounded-[18px] bg-[#F6E9E7] p-4">
              <p className="text-sm leading-relaxed text-[#4E4547]">{t("اسألي عن أي دواء أو منتج عناية: طريقة الاستعمال، البديل، الروتين المناسب لبشرتك... يجيبك مساعد Carelink فوراً، وإذا احتاج سؤالك صيدلياً أو طبيباً مختصاً نحوّله لفريقنا ويصلك الرد في «طلباتي» بعد بعض الوقت.", "Ask about any medicine or care product: how to use it, alternatives, the right routine for your skin... The Carelink assistant answers right away, and if your question needs a pharmacist or a specialist doctor we refer it to our team and the reply reaches you in «My orders» after some time.")}</p>
            </div>
            <textarea className={input} rows={5} placeholder={t("اكتبي سؤالك هنا... (اذكري العمر والأدوية التي تأخذينها إن وُجدت)", "Write your question here... (mention age and any medicines you take)")} value={cText} onChange={(e) => setCText(e.target.value)} />
            <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-[#E8CFCB] bg-[#fff] p-3 text-sm font-bold text-[#4E4547]">
              📷 {cImage ? t("✓ أُرفقت صورة (اضغطي للتغيير)", "✓ Photo attached (tap to change)") : t("أرفقي صورة (علبة دواء، وصفة، مشكلة بالبشرة) — اختياري", "Attach a photo (medicine box, prescription, skin issue) — optional")}
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setCImage(await resizeImage(f).catch(() => null));
              }} />
            </label>
            {cErr && <p className="rounded-2xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-700">{cErr}</p>}
            <button className={`${btn} w-full bg-[#93545F] text-white`} disabled={cBusy || cText.trim().length < 3} onClick={sendConsult}>
              {cBusy ? t("جارٍ الإرسال...", "Sending...") : t("أرسلي الاستشارة", "Send consultation")}
            </button>
            <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">⚠️ {t("المعلومات المقدّمة عامة ولا تغني عن استشارة الطبيب. في الحالات الطارئة (ضيق نفس، ألم في الصدر، نزيف...) توجّهي فوراً إلى أقرب طوارئ أو اتصلي بالصليب الأحمر 140.", "Information is general and does not replace a doctor. In an emergency (shortness of breath, chest pain, bleeding...) go to the nearest emergency room or call the Red Cross on 140.")}</p>
          </div>
        )}
      </main>

      {/* ---------- cart action bar ---------- */}
      {tab === "cart" && cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-[68px] z-20 mx-auto flex max-w-md items-center gap-3 border-t border-[#EFE3DF] bg-[#fff] px-4 py-3">
          <div className="leading-tight">
            <p className="text-[11px] text-[#6B6163]">{t("المجموع", "Total")}</p>
            <p className="text-lg font-extrabold text-[#93545F]">{pricedTotal > 0 ? usd(pricedTotal) : "—"}{unpriced && pricedTotal > 0 ? " +" : ""}</p>
          </div>
          <button className={`${btn} h-[52px] flex-1 bg-[#93545F] py-0 text-white`}
            disabled={busy || area.trim().length < 2 || address.trim().length < 3 || (needsRx && !rxImage)} onClick={submit}>
            {busy ? t("جارٍ الإرسال...", "Sending...") : t("أرسل الطلب", "Send order")}
          </button>
        </div>
      )}

      {/* ---------- bottom navigation ---------- */}
      <nav aria-label={t("التنقل الرئيسي", "Main navigation")} className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-4 border-t border-[#EFE3DF] bg-[#fff] pb-[env(safe-area-inset-bottom)]">
        {navItems.map((n) => (
          <button key={n.k} onClick={() => setTab(n.k)} aria-current={n.active ? "page" : undefined}
            className={`relative flex h-[68px] flex-col items-center justify-center gap-1 text-[12px] font-bold ${n.active ? "text-[#93545F]" : "text-[#6B6163]"}`}>
            <span className="relative">
              <Icon d={n.d} size={22} />
              {!!n.badge && <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#93545F] px-1 text-[10px] font-extrabold text-white">{n.badge}</span>}
            </span>
            {n.label}
            {n.active && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-[#93545F]" />}
          </button>
        ))}
      </nav>

      {/* ---------- product details ---------- */}
      {detail && (() => {
        const l = detail.line;
        const v = view(l);
        const imgs = detail.images?.length ? detail.images : v.img ? [v.img] : [];
        const rx = l.kind === "pharmacy" && RX(l.product.type);
        const ctrl = l.kind === "pharmacy" && CTRL(l.product.type);
        const fav = isFav(l.key);
        const from = l.kind === "lattafa" ? t("نؤكد التوفر مع الشركة قبل التوصيل", "We confirm availability with the company") : t("يصلك من صيدليات Carelink الشريكة", "Delivered from Carelink partner pharmacies");
        return (
          <div className="fixed inset-0 z-40 mx-auto flex max-w-md flex-col bg-[#FBF6F3]" role="dialog" aria-modal="true" aria-label={v.name}>
            <div className="flex items-center justify-between px-4 pb-2 pt-3">
              <button onClick={() => setDetail(null)} aria-label={t("إغلاق", "Close")} className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E8DAD5] bg-[#fff]"><Icon d={P.close} size={20} /></button>
              <button onClick={() => toggleFav(l)} aria-label={fav ? t("إزالة من المفضلة", "Remove from favorites") : t("أضف إلى المفضلة", "Add to favorites")} className={`flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E8DAD5] bg-[#fff] ${fav ? "text-[#93545F]" : "text-[#3A3436]"}`}><Icon d={P.heart} size={20} fill={fav ? "currentColor" : "none"} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-32">
              <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4">
                {imgs.length ? imgs.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer" className="flex h-[320px] w-full shrink-0 snap-center items-center justify-center rounded-[22px] border border-[#EFE3DF] bg-[#fff]" aria-label={t("تكبير الصورة", "Zoom image")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={v.name} className="max-h-[296px] max-w-[90%] object-contain" />
                  </a>
                )) : <div className="flex h-[220px] w-full items-center justify-center rounded-[22px] border border-[#EFE3DF] bg-[#fff] text-[#E8CFCB]"><Icon d={P.pulse} size={64} /></div>}
              </div>
              {imgs.length > 1 && <p className="mt-1 text-center text-[11px] text-[#6B6163]">{imgs.length} {t("صور — اسحبي للمزيد", "photos — swipe for more")}</p>}
              <div className="mt-4 space-y-1.5">
                {v.brand && <p className="text-[13px] font-extrabold tracking-wide text-[#8C5A4F]">{v.brand}</p>}
                <h1 className="text-[21px] font-extrabold leading-snug" dir="auto">{v.name}</h1>
                {v.sub && <p className="text-sm text-[#6B6163]" dir="auto">{l.kind === "lattafa" ? (l.item.brand === "ZIPPO" ? t("التفاصيل", "Details") : t("الحجم", "Size")) : t("الدرجات", "Shades")}: {v.sub}</p>}
                <div className="flex items-center gap-2 pt-1">
                  {v.price != null
                    ? <span className="text-[26px] font-extrabold text-[#93545F]">{usd(v.price)}</span>
                    : <span className="text-base font-extrabold text-[#8C5A4F]">{t("السعر عند التأكيد", "Price on confirmation")}</span>}
                  {detail.avail && <span className="rounded-full bg-[#F6E9E7] px-2.5 py-1 text-xs font-bold text-[#93545F]">● {detail.avail}</span>}
                </div>
              </div>
              <div className="mt-4 space-y-2.5 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-4 text-sm">
                <p className="flex items-center gap-2.5"><span className="text-[#93545F]"><Icon d={P.truck} size={20} /></span>{from}</p>
                <p className="text-[#4E4547]">{t("نؤكد السعر والتوفر وكلفة التوصيل قبل الإرسال.", "We confirm price, availability and delivery cost before sending.")}</p>
                {(l.kind === "clarins" || l.kind === "deborah") && v.sub && <p className="text-[#4E4547]">{t("اكتبي الدرجة المطلوبة في ملاحظات الطلب.", "Write the shade you want in the order notes.")}</p>}
              </div>
              {(rx || ctrl) && (
                <div className="mt-3 rounded-[18px] border border-[#E8CFCB] bg-[#F6E9E7] p-4 text-sm">
                  <p className="font-extrabold">{ctrl ? t("هذا الدواء يُصرف حضورياً فقط", "This medicine is dispensed in store only") : t("دواء بوصفة طبية", "Prescription medicine")}</p>
                  <p className="mt-1 text-[#4E4547]">{ctrl ? t("لا يمكن طلبه عبر التطبيق. تواصل مع الصيدلي لمعرفة المتاح.", "It cannot be ordered in the app. Contact the pharmacist.") : t("عند إتمام الطلب ستُطلب صورة الوصفة، ويراجعها الصيدلي قبل التأكيد.", "At checkout you'll be asked for a photo of the prescription; the pharmacist reviews it before confirming.")}</p>
                  <Link href="/shop/chat" className="mt-2 inline-block font-extrabold text-[#93545F] underline">{t("تواصل مع الصيدلي", "Contact the pharmacist")}</Link>
                </div>
              )}
            </div>
            <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md items-center gap-3 border-t border-[#EFE3DF] bg-[#fff] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              <div className="leading-tight">
                <p className="text-[11px] text-[#6B6163]">{t("السعر", "Price")}</p>
                <p className="text-lg font-extrabold text-[#93545F]">{v.price != null ? usd(v.price) : "—"}</p>
              </div>
              {ctrl ? (
                <Link href="/shop/chat" className="flex h-[52px] flex-1 items-center justify-center rounded-2xl bg-[#93545F] text-base font-extrabold text-white">{t("تواصل مع الصيدلي", "Contact the pharmacist")}</Link>
              ) : (
                <button onClick={() => { addLine(l); setDetail(null); }} className="h-[52px] flex-1 rounded-2xl bg-[#93545F] text-base font-extrabold text-white active:bg-[#7A4450]">{t("أضف إلى السلة", "Add to cart")}</button>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );

  function DrugRow({ p }: { p: Product }) {
    const line: CartLine = { kind: "pharmacy", key: `p-${p.id}`, product: p, qty: 1 };
    return (
      <li className="flex items-center justify-between gap-3 rounded-[18px] border border-[#EFE3DF] bg-[#fff] p-3">
        <button className="min-w-0 text-start" onClick={() => setDetail({ line, avail: p.available ? t("متوفر", "Available") : null })}>
          <p className="truncate font-bold" dir="auto">{p.name}</p>
          <p className="text-xs text-[#6B6163]">
            {p.brand ? `${p.brand} · ` : ""}
            {p.available ? <span className="font-bold text-[#93545F]">{t("متوفر", "Available")}</span> : <span className="text-amber-700">{t("نتحقق من توفره", "Checking availability")}</span>}
            {RX(p.type) && <span className="ms-1 rounded-full bg-[#F6E9E7] px-2 font-bold text-[#8C5A4F]">{t("بوصفة", "Rx")}</span>}
          </p>
        </button>
        {CTRL(p.type) ? (
          <Link href="/shop/chat" className="shrink-0 rounded-xl border border-[#E8CFCB] px-3 py-2 text-xs font-extrabold text-[#93545F]">{t("تواصل مع الصيدلي", "Ask pharmacist")}</Link>
        ) : (
          <button className="h-10 shrink-0 rounded-xl bg-[#93545F] px-3.5 text-sm font-extrabold text-white" onClick={() => addLine(line)}>{t("أضف", "Add")}</button>
        )}
      </li>
    );
  }
}
