import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/authServer";
import { COSMETICS, COSMETIC_RAW_NAMES } from "@/lib/cosmetics";
import { CLARINS_CATALOG } from "@/lib/clarins";
import lattafa from "@/data/lattafa-catalog.json";
import zippo from "@/data/zippo-catalog.json";
import deborah from "@/data/deborah-catalog.json";

export const dynamic = "force-dynamic";
const PAGE = 60;

/**
 * «كتالوج التطبيق» (3 Dec 2026): the command center shows the catalog exactly the way the Carelink app
 * arranges it — the same sections, photos and customer prices — plus what staff need: stock per pharmacy and
 * which items still miss a photo or a price.
 */
const SECTIONS: { key: string; label: string; img: string }[] = [
  { key: "makeup", label: "التجميل", img: "/deborah/d01-hd.jpg" },
  { key: "skin", label: "العناية بالبشرة", img: "/official/cerave/cv05.jpg" },
  { key: "hair", label: "العناية بالشعر", img: "/official/loreal/t48.jpg" },
  { key: "pharmacy", label: "الصيدلية", img: "/official/lrp/l11.jpg" },
  { key: "lattafa", label: "العطور (لطافة)", img: "/lattafa/LAT-5846.jpg" },
  { key: "zippo", label: "نظارات ZIPPO", img: "/zippo/OB21-22.jpg" },
  { key: "original", label: "✨ عطور أصلية", img: "/official/owner/mla-own-op14.jpg" },
  { key: "perfume", label: "عطور ومزيلات", img: "/lattafa/LAT-5846.jpg" },
  { key: "baby", label: "حليب الأطفال والطفل", img: "/official/novalac/n00.jpg" },
  { key: "clarins", label: "Clarins · Clinique", img: "/official/q02.jpg" },
  { key: "deborah", label: "Deborah", img: "/deborah/d01-hd.jpg" },
  { key: "body", label: "العناية الشخصية", img: "/official/vichy/v17.jpg" },
  { key: "dental", label: "الأسنان", img: "/official/optimal/32.jpg" },
  { key: "devices", label: "أجهزة ومستلزمات", img: "/official/optimal/13.jpg" },
  { key: "food", label: "أغذية", img: "/official/novalac/n00.jpg" },
];

interface Card {
  id: string;
  name: string;
  brand?: string;
  image: string | null;
  price: number | null;
  note?: string;
  stock?: { branch: string; qty: number }[];
}

type InvRow = { name: string; imageUrl: string | null; inventory: { qtyOnHand: number; qtyReserved: number; price: { toString(): string }; branch: { name: string } }[] };

async function liveStock(names: string[]) {
  if (!names.length) return new Map<string, InvRow>();
  const rows: InvRow[] = await prisma.product.findMany({
    where: { name: { in: names } },
    select: {
      name: true, imageUrl: true,
      inventory: { where: { branch: { status: "ACTIVE" } }, select: { qtyOnHand: true, qtyReserved: true, price: true, branch: { select: { name: true } } } },
    },
  });
  return new Map(rows.map((r) => [r.name, r]));
}
/** Same rule as the app: the lowest selling price among the pharmacies that have it in stock. */
function summarize(rows: InvRow[]) {
  let price: number | null = null;
  const stock: { branch: string; qty: number }[] = [];
  for (const p of rows)
    for (const r of p.inventory) {
      const free = r.qtyOnHand - r.qtyReserved;
      if (free <= 0) continue;
      stock.push({ branch: r.branch.name, qty: free });
      const v = Number(r.price.toString());
      if (v > 0) price = price === null ? v : Math.min(price, v);
    }
  return { price, stock };
}

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!(await getCurrentUser())) {
    return <p className="p-6 text-center font-bold">الرجاء <Link href="/login" className="underline">تسجيل الدخول</Link>.</p>;
  }
  const sp = await searchParams;
  const sec = sp.sec ?? "";
  const q = (sp.q ?? "").trim().toUpperCase();
  const miss = sp.miss ?? ""; // "", "img", "price"
  const page = Math.max(1, Number(sp.page) || 1);
  const terms = q.split(/\s+/).filter(Boolean);
  const hit = (s: string) => terms.every((t) => s.toUpperCase().includes(t));

  const href = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, x] of Object.entries({ sec, q: sp.q, miss, ...o })) if (x !== undefined && x !== "") p.set(k, String(x));
    return `/dashboard/catalog${p.size ? `?${p}` : ""}`;
  };

  let cards: Card[] = [];
  let total = 0;
  let more = false;

  if (sec === "lattafa") {
    const all = (lattafa as { id: string; brand: string; name: string; size: string; price: number; image: string | null }[])
      .filter((i) => hit(`${i.brand} ${i.name} ${i.size}`))
      .map((i) => ({ id: i.id, name: `${i.name} ${i.size}`, brand: i.brand, image: i.image, price: i.price, note: "سعر ثابت من شركة لطافة" }));
    const f = all.filter((c) => (miss === "img" ? !c.image : miss === "price" ? !c.price : true));
    total = f.length; cards = f.slice(0, page * PAGE); more = f.length > cards.length;
  } else if (sec === "zippo") {
    const all = (zippo as { id: string; name: string; size: string; code: string | null; price: number; image: string | null; diopters?: string[] }[])
      .filter((i) => hit(`ZIPPO ${i.name} ${i.code ?? ""}`))
      .map((i) => ({ id: i.id, name: `${i.name} (${i.code ?? ""})`, brand: "ZIPPO", image: i.image, price: i.price, note: i.diopters?.length ? `القياسات ${i.diopters.join(" ")}` : i.size }));
    const f = all.filter((c) => (miss === "img" ? !c.image : miss === "price" ? !c.price : true));
    total = f.length; cards = f.slice(0, page * PAGE); more = f.length > cards.length;
  } else if (sec === "deborah") {
    const f = (deborah as { id: string; name: string; price: number; image: string }[])
      .filter((i) => hit(i.name))
      .map((i) => ({ id: i.id, name: i.name, brand: "DEBORAH", image: i.image, price: i.price, note: "تُرسل الطلبات إلى الجواد كير" }))
      .filter((c) => (miss === "img" ? !c.image : miss === "price" ? !c.price : true));
    total = f.length; cards = f;
  } else if (sec === "clarins") {
    const list = CLARINS_CATALOG.filter((i) => hit(`${i.brand} ${i.name} ${i.raw}`));
    const live = await liveStock(list.map((i) => i.raw));
    const f = list.map((i) => {
      const s = summarize(live.get(i.raw) ? [live.get(i.raw)!] : []);
      return { id: i.id, name: i.name + (i.shades ? ` — ${i.shades}` : ""), brand: i.brand, image: i.image, price: s.price ?? i.price, stock: s.stock };
    }).filter((c) => (miss === "img" ? !c.image : miss === "price" ? !c.price : true));
    total = f.length; cards = f;
  } else if (sec === "pharmacy") {
    // Medicines: in-stock products that are not in the beauty & care catalog, alphabetical (or searched).
    const rows: InvRow[] = await prisma.product.findMany({
      where: {
        ...(terms.length ? { AND: terms.map((t) => ({ name: { contains: t, mode: "insensitive" as const } })) } : {}),
        inventory: { some: { qtyOnHand: { gt: 0 }, branch: { status: "ACTIVE" } } },
      },
      select: {
        name: true, imageUrl: true,
        inventory: { where: { branch: { status: "ACTIVE" } }, select: { qtyOnHand: true, qtyReserved: true, price: true, branch: { select: { name: true } } } },
      },
      orderBy: { name: "asc" },
      take: page * PAGE + 200,
    });
    const meds = rows.filter((r) => !COSMETIC_RAW_NAMES.has(r.name.replace(/\s+/g, " ").trim().toUpperCase()));
    const f = meds.map((r) => ({ id: r.name, name: r.name, image: r.imageUrl, ...summarize([r]) }))
      .filter((c) => (miss === "img" ? !c.image : miss === "price" ? !c.price : true));
    cards = f.slice(0, page * PAGE); more = f.length > cards.length || rows.length === page * PAGE + 200; total = f.length;
  } else if (sec) {
    const list = COSMETICS.filter((i) => (sec === "original" ? !!i.original : i.cat === sec) && hit(`${i.name} ${(i.raws ?? [i.raw]).join(" ")}`))
      .sort((a, b) => Number(!!b.image) - Number(!!a.image));
    const pre = miss === "img" ? list.filter((i) => !i.image) : list;
    // Resolve against live stock in pages, like the app (only items that exist and are in stock).
    const out: Card[] = [];
    let cursor = 0;
    while (out.length < page * PAGE && cursor < pre.length) {
      const slice = pre.slice(cursor, cursor + 300);
      cursor += slice.length;
      const live = await liveStock(slice.flatMap((i) => i.raws ?? [i.raw]));
      for (const i of slice) {
        const rows = (i.raws ?? [i.raw]).map((r) => live.get(r)).filter((r): r is InvRow => !!r);
        const s = summarize(rows);
        if (!s.stock.length) continue;
        const c: Card = { id: i.id, name: i.name, image: i.image, price: s.price ?? i.price, stock: s.stock };
        if (miss === "price" && c.price) continue;
        out.push(c);
      }
    }
    cards = out.slice(0, page * PAGE); more = cursor < pre.length || out.length > cards.length; total = pre.length;
  }

  const secLabel = SECTIONS.find((s) => s.key === sec)?.label;
  const chip = (a: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-bold ${a ? "border-[#93545F] bg-[#93545F] text-white" : "border-[#E8DAD5] bg-white text-[#3A3436]"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#3A3436]">{secLabel ? secLabel : "كتالوج التطبيق"}</h1>
          <p className="mt-1 text-sm text-[#7A6E70]">
            {secLabel ? "كما يراه الزبون في تطبيق carelink: الصورة والسعر، مع مخزون كل صيدلية (لا يظهر للزبون)." : "نفس أقسام تطبيق carelink وترتيبه. اختر قسماً."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/catalog/missing" className="rounded-2xl border border-[#E8CFCB] bg-white px-4 py-2 text-sm font-bold text-[#93545F]">النواقص لكل صيدلية</Link>
          {sec && <Link href="/dashboard/catalog" className="rounded-2xl border border-[#E8CFCB] bg-white px-4 py-2 text-sm font-bold text-[#93545F]">← كل الأقسام</Link>}
          <a href="https://analytics.google.com/analytics/web/" target="_blank" rel="noreferrer" className="rounded-2xl border border-[#E8DAD5] bg-white px-4 py-2 text-sm font-bold">📊 إحصاءات الزوار ↗</a>
          <a href="/shop" target="_blank" rel="noreferrer" className="rounded-2xl bg-[#93545F] px-4 py-2 text-sm font-bold text-white">فتح التطبيق ↗</a>
        </div>
      </div>

      {!sec && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SECTIONS.map((s) => (
            <Link key={s.key} href={href({ sec: s.key, page: undefined })} className="overflow-hidden rounded-[20px] border border-[#EFE3DF] bg-white transition hover:border-[#C9A1A7]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.img} alt="" className="aspect-[4/3] w-full bg-[#F6ECE9] object-cover" />
              <p className="px-3 py-2.5 text-center text-sm font-extrabold text-[#3A3436]">{s.label}</p>
            </Link>
          ))}
        </div>
      )}

      {sec && (
        <>
          <form className="flex gap-2" action="/dashboard/catalog">
            <input type="hidden" name="sec" value={sec} />
            {miss && <input type="hidden" name="miss" value={miss} />}
            <input name="q" defaultValue={sp.q ?? ""} placeholder="ابحث في هذا القسم..." className="w-full rounded-2xl border border-[#E8CFCB] bg-white px-4 py-3" />
            <button className="rounded-2xl bg-[#93545F] px-5 font-bold text-white">بحث</button>
          </form>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Link className={chip(!miss)} href={href({ miss: undefined, page: undefined })}>الكل</Link>
            <Link className={chip(miss === "img")} href={href({ miss: "img", page: undefined })}>بلا صورة</Link>
            <Link className={chip(miss === "price")} href={href({ miss: "price", page: undefined })}>بلا سعر</Link>
          </div>
          <p className="text-sm text-[#7A6E70]">{sec === "pharmacy" ? `${cards.length}${more ? "+" : ""} صنف متوفر` : `${total} صنف`}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {cards.map((c) => (
              <div key={c.id} className="flex flex-col overflow-hidden rounded-[20px] border border-[#EFE3DF] bg-white">
                <div className="flex aspect-square items-center justify-center bg-[#FBF6F3]">
                  {c.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={c.image} alt="" loading="lazy" className="h-full w-full object-contain p-2" />
                    : <span className="rounded-full bg-[#FBE6E9] px-3 py-1 text-xs font-bold text-[#B4283F]">بلا صورة</span>}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  {c.brand && <p className="text-[11px] font-bold text-[#93545F]">{c.brand}</p>}
                  <p className="line-clamp-2 text-sm font-bold leading-snug text-[#3A3436]" dir="ltr">{c.name}</p>
                  <p className="mt-auto pt-1 text-lg font-extrabold text-[#93545F]">
                    {c.price ? `${Number.isInteger(c.price) ? c.price : c.price.toFixed(2)}$` : <span className="text-xs font-bold text-[#B4283F]">بلا سعر</span>}
                  </p>
                  {c.stock && (
                    <p className="text-[11px] leading-snug text-[#7A6E70]">
                      {c.stock.length ? c.stock.map((s) => `${s.branch} (${s.qty})`).join("، ") : "نفد"}
                    </p>
                  )}
                  {c.note && <p className="text-[11px] text-[#7A6E70]">{c.note}</p>}
                </div>
              </div>
            ))}
          </div>
          {!cards.length && <p className="rounded-2xl bg-white p-6 text-center text-[#7A6E70]">لا أصناف هنا.</p>}
          {more && (
            <Link href={href({ page: page + 1 })} scroll={false} className="block w-full rounded-2xl border border-[#E8CFCB] bg-white py-3 text-center font-bold text-[#93545F]">
              عرض المزيد
            </Link>
          )}
        </>
      )}
    </div>
  );
}
