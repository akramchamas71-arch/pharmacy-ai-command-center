"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./navConfig";
import { useCurrentUser } from "@/lib/userContext";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const user = useCurrentUser();

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.anyOf) return true;
    return item.anyOf.some((p) => user.permissions.includes(p));
  });

  return (
    <aside className="flex h-full w-64 flex-col rounded-[24px] border border-[#E8DAD5] bg-white shadow-[0_6px_20px_-14px_rgba(90,50,58,0.35)]">
      <div className="flex items-center gap-3 border-b border-[#EFE4E0] px-5 py-4">
        <img src="/brand/logo-mark.jpg" alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0">
          <p dir="ltr" className="text-left text-[21px] font-bold leading-none tracking-wide" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
            <span className="text-[#4A4546]">care</span><span className="text-[#B07A7E]">link</span>
          </p>
          <p className="mt-1 text-[11px] font-bold leading-snug text-slate-500">مركز القيادة</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`pop-nav flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm ${
                active
                  ? "border-[#E8CFCB] bg-sun font-extrabold text-ink"
                  : "border-transparent font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
        {/* Google Analytics for the CareLink shop (owner, 10 Dec 2026) */}
        <a
          href="https://analytics.google.com/analytics/web/"
          target="_blank"
          rel="noreferrer"
          onClick={onNavigate}
          className="pop-nav flex items-center gap-2.5 rounded-2xl border border-transparent px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <span className="text-base leading-none">📈</span>
          إحصاءات الزوار ↗
        </a>
      </nav>

      <div className="border-t border-[#EFE4E0] p-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p className="truncate text-xs font-bold text-slate-800">{user.name}</p>
          <p className="truncate text-[11px] text-slate-500">{user.branch?.name ?? "كل الفروع"}</p>
        </div>
      </div>
    </aside>
  );
}
