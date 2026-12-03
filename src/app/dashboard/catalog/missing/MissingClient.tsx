"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Draft = { price: number; publishedAt: string | Date | null } | null;
type Row = { productId: string; name: string; qty: number; image: string | null; draft: Draft };

export function PublishBar({ branchId, branchName, pending }: { branchId: string; branchName: string; pending: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function publish() {
    if (!confirm(`نقل ${pending} سعراً من المسودات إلى التطبيق لصيدلية ${branchName}؟`)) return;
    setBusy(true);
    const r = await fetch("/api/catalog-drafts/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? `نُقل ${j.drafts ?? 0} سعراً إلى التطبيق ✓` : j.error ?? "تعذّر النقل");
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[#F6E9E7] p-4">
      <p className="text-sm font-bold text-[#3A3436]">
        {pending ? `${pending} سعر في المسودة لم يُنقل بعد إلى التطبيق.` : "لا مسودات بانتظار النقل."}
        {msg && <span className="mr-2 text-[#2E7D5B]">{msg}</span>}
      </p>
      <button disabled={!pending || busy} onClick={publish} className="rounded-2xl bg-[#93545F] px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-50">
        {busy ? "جارٍ النقل…" : "نقل إلى التطبيق"}
      </button>
    </div>
  );
}

function PriceCell({ branchId, row }: { branchId: string; row: Row }) {
  const [val, setVal] = useState(row.draft ? String(row.draft.price) : "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [published, setPublished] = useState(!!row.draft?.publishedAt);
  async function save() {
    const v = val.trim() === "" ? null : Number(val);
    if (v !== null && !(v > 0)) { setState("error"); return; }
    if (v === (row.draft?.price ?? null)) return;
    setState("saving");
    const r = await fetch("/api/catalog-drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId, productId: row.productId, price: v }) });
    setState(r.ok ? "saved" : "error");
    if (r.ok) { setPublished(false); row.draft = v === null ? null : { price: v, publishedAt: null }; }
  }
  return (
    <div className="flex items-center gap-2">
      <input
        inputMode="decimal"
        value={val}
        onChange={(e) => { setVal(e.target.value); setState("idle"); }}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        placeholder="السعر $"
        className="w-24 rounded-xl border border-[#E8CFCB] bg-white px-3 py-2 text-left"
        dir="ltr"
      />
      <span className="text-xs font-bold">
        {state === "saving" ? <span className="text-[#7A6E70]">…</span>
          : state === "error" ? <span className="text-[#B4283F]">خطأ</span>
          : row.draft ? (published ? <span className="text-[#2E7D5B]">منشور</span> : <span className="text-[#9A6200]">مسودة</span>)
          : null}
      </span>
    </div>
  );
}

export function PriceRows({ branchId, rows }: { branchId: string; rows: Row[] }) {
  if (!rows.length) return <p className="rounded-[20px] bg-white p-6 text-center text-[#7A6E70]">كل الأصناف المتوفرة لها سعر ✓</p>;
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#EFE3DF] bg-white">
      <table className="w-full text-sm">
        <thead className="bg-[#F6ECE9] text-right text-xs text-[#7A3F4A]">
          <tr><th className="p-3">الصورة</th><th className="p-3">الصنف (كما في السوفت فارم)</th><th className="p-3">الكمية</th><th className="p-3">سعر المبيع ($)</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.productId} className="border-t border-[#F0E5E1]">
              <td className="p-2">
                {r.image
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={r.image} alt="" className="h-12 w-12 rounded-lg object-contain" />
                  : <span className="text-[11px] text-[#B5A9AB]">—</span>}
              </td>
              <td className="p-3 font-bold" dir="ltr">{r.name}</td>
              <td className="p-3">{r.qty}</td>
              <td className="p-3"><PriceCell branchId={branchId} row={r} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
