/**
 * Opening hours of the pharmacies (owner's table, 30 Nov 2026), in Beirut time. Used so the AI never
 * sends a reservation request to a closed pharmacy (nobody would answer, and the customer would be
 * left waiting), and so it can tell the customer honestly when the pharmacy opens.
 *
 * Matched by the branch's WhatsApp number (stable) with a name fallback.
 */
type Day = { open: number; close: number }; // minutes from midnight; close > 1440 = after midnight
type Schedule = { label: string; days: Record<number, Day> }; // 0 = Sunday … 6 = Saturday

const H = (h: number, m = 0) => h * 60 + m;
const every = (d: Day) => ({ 0: d, 1: d, 2: d, 3: d, 4: d, 5: d, 6: d });
const weekSun = (wk: Day, sun: Day) => ({ ...every(wk), 0: sun });

const STD: Schedule = {
  label: "من الإثنين إلى السبت ٨:٠٠ ص – ١١:٠٠ م، والأحد ١٠:٠٠ ص – ٦:٠٠ م",
  days: weekSun({ open: H(8), close: H(23) }, { open: H(10), close: H(18) }),
};
const DAILY_8_23: Schedule = { label: "كل أيام الأسبوع ٨:٠٠ ص – ١١:٠٠ م", days: every({ open: H(8), close: H(23) }) };
const RASOUL: Schedule = { label: "كل أيام الأسبوع ٨:٠٠ ص – ٢:٠٠ بعد منتصف الليل", days: every({ open: H(8), close: H(26) }) };

const BY_PHONE: Record<string, Schedule> = {
  "+96179046726": RASOUL, // الرسول
  "+96176725839": STD, // يحيى
  "+96176799764": STD, // فارماكير
  "+96181012766": STD, // طالب
  "+96171595850": DAILY_8_23, // الجواد كير
  "+96181944168": DAILY_8_23, // العاصي
};
const BY_NAME: [string, Schedule][] = [
  ["الرسول", RASOUL], ["يحيى", STD], ["فارماكير", STD], ["طالب", STD], ["الجواد", DAILY_8_23], ["العاصي", DAILY_8_23],
];

/** Stop sending new requests this many minutes before closing (nobody answers in the last minutes). */
const CLOSING_MARGIN = 15;

export function scheduleFor(b: { name?: string | null; whatsappNumber?: string | null }): Schedule | null {
  if (b.whatsappNumber && BY_PHONE[b.whatsappNumber]) return BY_PHONE[b.whatsappNumber];
  const n = b.name ?? "";
  return BY_NAME.find(([k]) => n.includes(k))?.[1] ?? null;
}

/** Current Beirut weekday (0=Sun) and minute of day. */
export function beirutNow(d = new Date()): { day: number; min: number; text: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Beirut", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const hh = Number(get("hour")) % 24;
  const mm = Number(get("minute"));
  const dayAr = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][day];
  return { day, min: hh * 60 + mm, text: `${dayAr} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}` };
}

const fmt = (m: number) => {
  const mm = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(mm / 60), mi = mm % 60;
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
};

/**
 * Is the branch open now (with the closing margin)? Unknown schedule → treated as open.
 * `opensAt` is a human text like "اليوم 10:00" / "غداً 08:00" when closed.
 */
export function branchStatus(b: { name?: string | null; whatsappNumber?: string | null }, d = new Date()) {
  const s = scheduleFor(b);
  if (!s) return { known: false, open: true, hours: null as string | null, opensAt: null as string | null };
  const { day, min } = beirutNow(d);
  const today = s.days[day];
  const yesterday = s.days[(day + 6) % 7];
  const openToday = min >= today.open && min < today.close - CLOSING_MARGIN;
  const openFromYesterday = yesterday.close > 1440 && min < yesterday.close - 1440 - CLOSING_MARGIN;
  if (openToday || openFromYesterday) return { known: true, open: true, hours: s.label, opensAt: null };
  const opensAt = min < today.open ? `اليوم ${fmt(today.open)}` : `غداً ${fmt(s.days[(day + 1) % 7].open)}`;
  return { known: true, open: false, hours: s.label, opensAt };
}

/** One line per branch for the AI's system prompt. */
export function hoursBlock(branches: { name: string; whatsappNumber: string | null }[], d = new Date()): string {
  const now = beirutNow(d);
  const lines = branches.map((b) => {
    const st = branchStatus(b, d);
    if (!st.known) return `- ${b.name}: الدوام غير مسجّل`;
    return `- ${b.name}: ${st.open ? "مفتوحة الآن" : `مغلقة الآن — تفتح ${st.opensAt}`} (الدوام: ${st.hours})`;
  });
  return `\n\nدوام الصيدليات (للاستخدام الداخلي — لا تذكر اسم الصيدلية للعميل). الوقت الآن في بيروت: ${now.text}\n${lines.join("\n")}\nقاعدة: لا ترسل request_branch_reservation لصيدلية مغلقة (النظام يرفضه أصلاً)؛ اختر صيدلية مفتوحة. إن لم تكن أي صيدلية مناسبة مفتوحة الآن، أخبر الزبون بصدق ولطف أن الصيدلية مغلقة حالياً وتفتح في الوقت المذكور، وأنه يستطيع إعادة إرسال طلبه عندها (أو يُتابَع معه عند الافتتاح)، ولا تقل إنك تتحقق الآن.`;
}
