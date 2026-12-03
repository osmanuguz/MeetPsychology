/**
 * Vercel Serverless /api/send-email uç noktasına arka planda e-posta bildirimi isteği gönderir.
 * RESEND_API_KEY tanımlı değilse veya yerel geliştirme ortamındaysa kullanıcı akışını kesinlikle engellemez.
 */
export async function epostaBildirimiGonder({ to, subject, baslik, mesaj, detaylar = [] }) {
  if (!to || !subject || !mesaj) return;
  try {
    await fetch("/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, subject, baslik, mesaj, detaylar }),
    });
  } catch {
    // Arka plan bildirimi başarısız olsa bile temel randevu işlemi kesintiye uğramaz
  }
}
