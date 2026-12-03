import { NextResponse } from "next/server";

/**
 * Digital Asset Links for the Google Play app (Trusted Web Activity), served at /.well-known/assetlinks.json
 * (rewrite in next.config.js). Lets the Android app open /shop full-screen without the browser bar.
 * ANDROID_PACKAGE = the app's package name; ANDROID_SHA256 = comma-separated SHA-256 signing-certificate
 * fingerprints (the upload key from PWABuilder and, after the first upload, the "App signing key" shown in
 * Play Console → Setup → App integrity). Set both in Railway — no code change needed.
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE || "app.carelink.shop";
  const fps = (process.env.ANDROID_SHA256 || "").split(",").map((s) => s.trim()).filter(Boolean);
  return NextResponse.json(
    fps.length
      ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fps } }]
      : [],
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
