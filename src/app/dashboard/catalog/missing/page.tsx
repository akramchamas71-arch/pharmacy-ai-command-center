import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/authServer";
import { COSMETICS, UNAVAILABLE_NAMES } from "@/lib/cosmetics";
import { CLARINS_CATALOG } from "@/lib/clarins";
import { listDrafts } from "@/lib/catalogDrafts";
import { PriceRows, PublishBar } from "./MissingClient";

export const dynamic = "force-dynamic";

/**
 * «النواقص لكل صيدلية» (3 Dec 2026): per pharmacy, the in-stock items that have no price (staff type a price,
 * saved as a draft, then «نقل إلى التطبيق» publishes them) and the beauty & care items that have no photo.
 */
export default async function MissingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await getCurrentUser();
  if (!user) return <p className="p-6 text-center font-bold">الرجاء <Link href="/login" className="underline">تسجيل الدخول</Link>.</p>;
  const sp = await searchParams;
  const kind = sp.kind === "image" ? "image" : "price";
  const q = (sp.q ?? "").trim();

  const branches: { id: string; name: string }[] = await prisma.branch.findMany({
    where: { status: "ACTIVE", ...(user.branch ? { id: user.branch.id } : {}) },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const branchId = user.branch?.id ?? sp.branch ?? branches[0]?.id;
  const branch = branches.find((b) => b.id === branchId);

  // Photos we know (beauty catalog + Clarins), by product name.
  const photo = new Map<string, string>();
  for (const i of COSMETICS) if (i.image) for (const r of i.raws ?? [i.raw]) photo.set(r, i.image);
  for (const i of CLARINS_CATALOG) if (i.image) photo.set(i.raw, i.image);
  const noPhotoNames = [
    ...COSMETICS.filter((i) => !i.image).flatMap((i) => i.raws ?? [i.raw]),
    ...CLARINS_CATALOG.filter((i) => !i.image).map((i) => i.raw),
  ];

  const inStock = { qtyOnHand: { gt: 0 }, NOT: { product: { name: { in: UNAVAILABLE_NAMES } } } };
  const [priceCounts, imageCounts] = await Promise.all([
    prisma.inventory.groupBy({ by: ["branchId"], where: { ...inStock, price: { lte: 0 } }, _count: { _all: true } }),
    prisma.inventory.groupBy({ by: ["branchId"], where: { ...inStock, product: { name: { in: noPhotoNames } } }, _count: { _all: true } }),
  ]);
  const cnt = (rows: { branchId: string; _count: { _all: number } }[], id: string) => rows.find((r) => r.branchId === id)?._count._all ?? 0;

  type Row = { qtyOnHand: number; product: { id: string; name: string; imageUrl: string | null } };
  const rows: Row[] = branchId
    ? await prisma.inventory.findMany({
        where: {
          branchId,
          ...inStock,
          ...(kind === "price" ? { price: { lte: 0 } } : { product: { name: { in: noPhotoNames } } }),
          ...(q ? { product: { name: { contains: q, mode: "insensitive" as const }, ...(kind === "image" ? { name: { in: noPhotoNames, contains: q, mode: "insensitive" as const } } : {}) } } : {}),
        },
        select: { qtyOnHand: true, product: { select: { id: true, name: true, imageUrl: true } } },
        orderBy: { product: { name: "asc" } },
        take: 400,
      })
    : [];
  const drafts = branchId ? await listDrafts(branchId) : [];
  const pending = drafts.filter((d) => !d.publishedAt).length;

  const href = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ branch: branchId, kind, q: sp.q, ...o })) if (v) p.set(k, v);
    return `/dashboard/catalog/missing?${p}`;
  };
  const chip = (a: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-bold ${a ? "border-[#93545F] bg-[#93545F] text-white" : "border-[#E8DAD5] bg-white text-[#3A3436]"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#3A3436]">النواقص لكل صيدلية</h1>
          <p className="mt-1 text-sm text-[#7A6E70]">الأصناف المتوفرة بلا سعر أو بلا صورة. السعر الذي تكتبونه يُحفظ مسودة، ولا يراه الزبون إلا بعد «نقل إلى التطبيق».</p>
        </div>
        <Link href="/dashboard/catalog" className="rounded-2xl border border-[#E8CFCB] bg-white px-4 py-2 text-sm font-bold text-[#93545F]">← كتالوج التطبيق</Link>
      </div>

      {branches.length > 1 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {branches.map((b) => (
            <Link key={b.id} className={chip(b.id === branchId)} href={href({ branch: b.id, q: undefined })}>
              {b.name} · {kind === "price" ? cnt(priceCounts, b.id) : cnt(imageCounts, b.id)}
            </Link>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Link className={chip(kind === "price")} href={href({ kind: "price", q: undefined })}>بلا سعر ({branchId ? cnt(priceCounts, branchId) : 0})</Link>
        <Link className={chip(kind === "image")} href={href({ kind: "image", q: undefined })}>بلا صورة ({branchId ? cnt(imageCounts, branchId) : 0})</Link>
        <form className="flex flex-1 gap-2" action="/dashboard/catalog/missing">
          <input type="hidden" name="branch" value={branchId ?? ""} />
          <input type="hidden" name="kind" value={kind} />
          <input name="q" defaultValue={sp.q ?? ""} placeholder="ابحث بالاسم..." className="w-full min-w-[160px] rounded-2xl border border-[#E8CFCB] bg-white px-4 py-2.5" />
          <button className="rounded-2xl bg-[#93545F] px-5 font-bold text-white">بحث</button>
        </form>
      </div>

      {kind === "price" && branchId && <PublishBar branchId={branchId} branchName={branch?.name ?? ""} pending={pending} />}

      {kind === "price" ? (
        <PriceRows
          branchId={branchId ?? ""}
          rows={rows.map((r) => ({
            productId: r.product.id,
            name: r.product.name,
            qty: r.qtyOnHand,
            image: photo.get(r.product.name) ?? r.product.imageUrl,
            draft: drafts.find((d) => d.productId === r.product.id) ?? null,
          }))}
        />
      ) : (
        <div className="overflow-hidden rounded-[20px] border border-[#EFE3DF] bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#F6ECE9] text-right text-xs text-[#7A3F4A]">
              <tr><th className="p-3">الصنف (كما في السوفت فارم)</th><th className="p-3">الكمية</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.product.id} className="border-t border-[#F0E5E1]">
                  <td className="p-3 font-bold" dir="ltr">{r.product.name}</td>
                  <td className="p-3">{r.qtyOnHand}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="p-6 text-center text-[#7A6E70]">لا نواقص هنا.</p>}
        </div>
      )}
      {rows.length === 400 && <p className="text-center text-sm text-[#7A6E70]">تظهر أول 400 — استعمل البحث للوصول إلى البقية.</p>}
    </div>
  );
}
