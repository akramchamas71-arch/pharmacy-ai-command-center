// Runs once when the Next.js server starts (Railway: a long-lived Node process).
// Starts the CareLink follow-up sweep: reminds pharmacies that have not answered a reservation request
// and tells the customer when a pharmacy still does not answer. Disable with CARELINK_SWEEP=off.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.CF_API_TOKEN && process.env.CF_ACCOUNT_ID && process.env.SOFTPHARM_SYNC !== "off") {
    // SoftPharm prices + stock, read from the pharmacies dashboard database: shortly after start, then every 3 hours.
    const { syncSoftpharm, repairFirstSyncZeroing } = await import("@/lib/softpharmSync");
    const sync = () => {
      const t0 = Date.now();
      repairFirstSyncZeroing()
        .then((r) => { if (r.repaired) console.log(`[softpharm] repaired ${r.repaired} rows`); })
        .then(() => syncSoftpharm())
        .then((r) => console.log(`[softpharm] sync done in ${Math.round((Date.now() - t0) / 1000)}s ${JSON.stringify(r)}`))
        .catch((e) => console.error("[softpharm] sync failed", e));
    };
    setTimeout(sync, 90 * 1000);
    const st = setInterval(sync, 3 * 60 * 60 * 1000);
    if (typeof st === "object" && st && "unref" in st) (st as { unref: () => void }).unref();
  }
  if (process.env.CARELINK_SWEEP === "off") return;
  const { sweepCarelinkInquiries } = await import("@/lib/carelink");
  const run = () => {
    sweepCarelinkInquiries()
      .then((r) => {
        if (r.reminded || r.gaveUp) console.log(`[carelink] sweep: reminded=${r.reminded} gaveUp=${r.gaveUp}`);
      })
      .catch((e) => console.error("[carelink] sweep failed", e));
  };
  setTimeout(run, 60 * 1000);
  const timer = setInterval(run, 5 * 60 * 1000);
  if (typeof timer === "object" && timer && "unref" in timer) (timer as { unref: () => void }).unref();
}
