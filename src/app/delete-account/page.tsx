import type { Metadata } from "next";

// Public page (no login): the account-deletion URL Google Play asks for. Linked from the app (حسابي) and /privacy.
export const metadata: Metadata = {
  title: "حذف الحساب | CareLink — Delete account",
  description: "كيف تحذف حسابك وبياناتك من تطبيق CareLink.",
};

const WA = "96179003663";
const MSG = encodeURIComponent("أرجو حذف حسابي وبياناتي من تطبيق CareLink. / Please delete my CareLink account and data.");

const wrap: React.CSSProperties = { maxWidth: 720, margin: "0 auto", padding: "32px 20px 64px", lineHeight: 1.9, fontSize: 16, color: "#3A3436" };
const box: React.CSSProperties = { background: "#fff", border: "1px solid #E8DAD5", borderRadius: 18, padding: "8px 24px 24px", marginBottom: 24 };
const btn: React.CSSProperties = { display: "inline-block", background: "#93545F", color: "#fff", borderRadius: 14, padding: "12px 20px", fontWeight: 800, textDecoration: "none" };

export default function DeleteAccountPage() {
  const link = `https://wa.me/${WA}?text=${MSG}`;
  return (
    <main style={{ background: "#FBF6F3", minHeight: "100vh" }}>
      <div style={wrap}>
        <section dir="rtl" lang="ar" style={box}>
          <h1 style={{ fontSize: 26, fontWeight: 800 }}>حذف حسابك وبياناتك — CareLink</h1>
          <p>لحذف حسابك في تطبيق CareLink وكل البيانات المرتبطة به، أرسل لنا طلب الحذف من رقم الهاتف المسجّل في حسابك:</p>
          <p><a style={btn} href={link}>أرسل طلب الحذف عبر واتساب</a></p>
          <p>
            <strong>ما يُحذف:</strong> حسابك (رقم الهاتف والاسم والعنوان)، ومحادثاتك، وأسئلة الاستشارة وصورها، وصور الوصفات الطبية.
            <br />
            <strong>ما قد نحتفظ به:</strong> سجلّ الفواتير والطلبات المنفّذة بالقدر الذي يفرضه القانون للمحاسبة، دون ربطه بحسابك، ثم يُحذف.
            <br />
            <strong>المدة:</strong> ننفّذ الطلب خلال 30 يوماً كحدّ أقصى ونؤكد لك ذلك على واتساب.
          </p>
          <p>السلة والمفضلة محفوظتان على جهازك فقط وتُحذفان بحذف التطبيق.</p>
        </section>
        <section dir="ltr" lang="en" style={box}>
          <h1 style={{ fontSize: 26, fontWeight: 800 }}>Delete your CareLink account and data</h1>
          <p>To delete your CareLink account and all data linked to it, send us a deletion request from the phone number registered in your account:</p>
          <p><a style={btn} href={link}>Send a deletion request on WhatsApp</a></p>
          <p>
            <strong>Deleted:</strong> your account (phone number, name, address), your chats, consultation questions and photos, and prescription photos.
            <br />
            <strong>May be kept:</strong> invoices and completed-order records only as long as the law requires for accounting, no longer linked to your account.
            <br />
            <strong>Timing:</strong> we complete the request within 30 days at most and confirm it on WhatsApp.
          </p>
          <p>Your cart and favourites are stored on your device only and are removed when you uninstall the app.</p>
        </section>
      </div>
    </main>
  );
}
