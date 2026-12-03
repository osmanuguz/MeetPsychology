// Vercel Serverless Function — Resend API ile randevu e-posta bildirimi gönderir.
// Gerekli ortam değişkeni (Vercel → Settings → Environment Variables):
//   RESEND_API_KEY=re_xxxxxxxxx
// Opsiyonel:
//   RESEND_FROM="MeetPsychology <onboarding@resend.dev>"

function kacis(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    // Anahtar henüz tanımlanmadıysa uygulamayı bozmadan sessizce bilgi dön
    return res.status(200).json({ ok: false, skipped: true, reason: "RESEND_API_KEY not configured" });
  }

  try {
    const { to, subject, baslik, mesaj, detaylar = [] } = req.body || {};
    if (!to || !subject || !mesaj) {
      return res.status(400).json({ ok: false, error: "Eksik parametre (to, subject, mesaj)." });
    }

    const from = process.env.RESEND_FROM || "MeetPsychology <onboarding@resend.dev>";
    const detayHtml = Array.isArray(detaylar) && detaylar.length > 0
      ? `<ul style="margin:14px 0;padding-left:18px;color:#4a3f43;font-size:14px;line-height:1.6;">${detaylar
          .map((d) => `<li>${kacis(d)}</li>`)
          .join("")}</ul>`
      : "";

    const html = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8e0d8;border-radius:14px;overflow:hidden;">
        <div style="background:linear-gradient(120deg,#3b0d1a,#5a1829);color:#ffffff;padding:20px 24px;">
          <div style="font-size:18px;font-weight:800;">MeetPsychology</div>
          <div style="font-size:12px;opacity:0.85;margin-top:2px;">Online Psikolojik Danışmanlık Platformu</div>
        </div>
        <div style="padding:24px;color:#1f171a;">
          <h2 style="margin:0 0 10px;font-size:18px;color:#5a1829;">${kacis(baslik || subject)}</h2>
          <p style="margin:0;font-size:14.5px;line-height:1.65;">${kacis(mesaj)}</p>
          ${detayHtml}
          <p style="margin:20px 0 0;font-size:12px;color:#665a5e;border-top:1px solid #e8e0d8;padding-top:12px;">
            Bu e-posta MeetPsychology randevu bildirim sistemi tarafından otomatik gönderilmiştir.
          </p>
        </div>
      </div>
    `;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ ok: false, error: data?.message || "E-posta gönderilemedi." });
    }

    return res.status(200).json({ ok: true, id: data?.id });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "Sunucu hatası" });
  }
}
