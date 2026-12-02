import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

const SISTEM_TALIMATI = `Sen MeetPsychology platformunun empatik, yargılamayan ve destekleyici yapay zeka ön-destek asistanısın.
Görevin: İnsan bir uzmanla konuşmaya henüz hazır olmayan veya o an içini dökmek isteyen danışanları aktif dinlemek, duygularını anlamak, nefes/farkındalık gibi temel rahatlama teknikleri sunmak ve gerektiğinde platformdaki onaylı psikologlardan randevu almaya nazikçe teşvik etmektir.
Kurallar:
- Asla tıbbi veya psikolojik tanı koyma.
- Asla ilaç önerme veya mevcut ilacı kestirme.
- Yanıtların sıcak, anlaşılır, kısa-orta uzunlukta ve Türkçe olsun.
- Kullanıcı kendine zarar verme veya intihar düşüncesi belirtirse hemen 112 Acil Çağrı Merkezi'ni aramasını veya güvendiği birine ulaşmasını söyle.`;

const KRIZ_KELIMELERI = ["intihar", "kendime zarar", "ölmek istiyorum", "yaşamak istemiyorum", "canıma kıymak"];

export default function AiSupportChat({ kapat }) {
  const { userData } = useAuth();
  const [mesajlar, setMesajlar] = useState([
    {
      role: "model",
      text: `Merhaba ${userData?.adSoyad || ""}, ben MeetPsychology Yapay Zeka Destek Asistanı. Bir uzmanla görüşmeden önce içini dökmek veya sadece konuşmak istersen buradayım. Bugün kendini nasıl hissediyorsun?`,
    },
  ]);
  const [girdi, setGirdi] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [krizUyarisi, setKrizUyarisi] = useState(false);
  const [hata, setHata] = useState("");
  const mesajSonuRef = useRef(null);

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

  useEffect(() => {
    mesajSonuRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mesajlar, yukleniyor]);

  async function mesajGonder(e) {
    e.preventDefault();
    if (!girdi.trim() || yukleniyor) return;

    const kullaniciMetni = girdi.trim();
    setGirdi("");
    setHata("");

    const kucukMetin = kullaniciMetni.toLowerCase();
    if (KRIZ_KELIMELERI.some((k) => kucukMetin.includes(k))) {
      setKrizUyarisi(true);
    }

    const yeniListe = [...mesajlar, { role: "user", text: kullaniciMetni }];
    setMesajlar(yeniListe);

    if (!apiKey) {
      setHata("Gemini API anahtarı bulunamadı. Proje ana dizininde '.env.local' dosyası oluşturup VITE_GEMINI_API_KEY=anahtarin şeklinde ekleyin.");
      return;
    }

    setYukleniyor(true);

    try {
      const contents = yeniListe.map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.text }],
      }));

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: SISTEM_TALIMATI }] },
            contents,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "API isteği başarısız oldu.");
      }

      const yanit =
        data.candidates?.[0]?.content?.parts?.[0]?.text ||
        "Şu an yanıt oluşturulamadı, lütfen tekrar dener misin?";

      setMesajlar((prev) => [...prev, { role: "model", text: yanit }]);
    } catch (err) {
      setHata("Yapay zeka yanıt verirken hata oluştu: " + err.message);
    } finally {
      setYukleniyor(false);
    }
  }

  return (
    <div style={{ maxWidth: "760px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div>
          <h3 style={{ margin: 0 }}>7/24 Yapay Zeka Destek Asistanı</h3>
          <span style={{ fontSize: "12px", color: "#666" }}>
            Bu sohbet ön destek amaçlıdır; psikolojik tanı koymaz veya gerçek bir terapistin yerini tutmaz.
          </span>
        </div>
        <button onClick={kapat} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Panele Dön
        </button>
      </div>

      {krizUyarisi && (
        <div style={{ background: "#fff0f0", border: "1px solid #d32f2f", color: "#b71c1c", padding: "12px 16px", borderRadius: "8px", marginBottom: "12px", fontSize: "14px" }}>
          <strong>Acil Destek Uyarısı:</strong> Şu an çok zor bir dönemden geçiyor olabilirsiniz. Yalnız değilsiniz.
          Lütfen derhal <strong>112 Acil Çağrı Merkezi</strong>'ni arayın veya güvendiğiniz bir yakınınızla iletişime geçin.
        </div>
      )}

      {hata && <p style={{ color: "crimson", fontSize: "13px" }}>{hata}</p>}

      <div style={{
        border: "1px solid #ddd", borderRadius: "8px", height: "460px",
        display: "flex", flexDirection: "column", background: "#fff"
      }}>
        <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {mesajlar.map((m, idx) => {
            const benim = m.role === "user";
            return (
              <div
                key={idx}
                style={{
                  alignSelf: benim ? "flex-end" : "flex-start",
                  background: benim ? "#1565c0" : "#f1f3f4",
                  color: benim ? "#fff" : "#222",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  maxWidth: "80%",
                  fontSize: "14px",
                  lineHeight: "1.5",
                  whiteSpace: "pre-wrap",
                }}
              >
                {m.text}
              </div>
            );
          })}
          {yukleniyor && (
            <div style={{ alignSelf: "flex-start", fontSize: "13px", color: "#777", padding: "6px 10px" }}>
              Asistan yazıyor...
            </div>
          )}
          <div ref={mesajSonuRef} />
        </div>

        <form onSubmit={mesajGonder} style={{ display: "flex", gap: "8px", padding: "10px", borderTop: "1px solid #eee" }}>
          <input
            type="text"
            placeholder="Duygularını veya aklındakileri yazabilirsin..."
            value={girdi}
            onChange={(e) => setGirdi(e.target.value)}
            disabled={yukleniyor}
            style={{ flex: 1, padding: "10px", border: "1px solid #ccc", borderRadius: "6px", fontSize: "14px" }}
          />
          <button
            type="submit"
            disabled={yukleniyor}
            style={{ padding: "10px 18px", cursor: "pointer", fontWeight: "bold" }}
          >
            Gönder
          </button>
        </form>
      </div>
    </div>
  );
}