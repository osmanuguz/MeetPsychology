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
    <div style={{ maxWidth: "800px", margin: "0 auto" }}>
      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>7/24 Yapay Zeka Destek Asistanı</h3>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Ön destek sohbeti — psikolojik tanı koymaz veya uzman psikoloğun yerini tutmaz.
          </p>
        </div>
        <button onClick={kapat} className="btn btn-secondary">
          Panele Dön
        </button>
      </div>

      {krizUyarisi && (
        <div className="alert-error" style={{ borderWidth: "1.5px" }}>
          <strong>Acil Destek Uyarısı:</strong> Şu an çok zor bir dönemden geçiyor olabilirsiniz. Yalnız değilsiniz.
          Lütfen derhal <strong>112 Acil Çağrı Merkezi</strong>'ni arayın veya güvendiğiniz bir yakınınızla iletişime geçin.
        </div>
      )}

      {hata && <div className="alert-error">{hata}</div>}

      <div className="card" style={{ padding: 0, overflow: "hidden", height: "490px", display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "12px", background: "var(--bg-soft)" }}>
          {mesajlar.map((m, idx) => {
            const benim = m.role === "user";
            return (
              <div
                key={idx}
                style={{
                  alignSelf: benim ? "flex-end" : "flex-start",
                  background: benim ? "var(--primary)" : "#fff",
                  color: benim ? "#fff" : "var(--text-main)",
                  border: benim ? "none" : "1px solid var(--border)",
                  padding: "12px 16px",
                  borderRadius: "14px",
                  borderBottomRightRadius: benim ? "4px" : "14px",
                  borderBottomLeftRadius: benim ? "14px" : "4px",
                  maxWidth: "80%",
                  fontSize: "14px",
                  lineHeight: "1.55",
                  whiteSpace: "pre-wrap",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                }}
              >
                {m.text}
              </div>
            );
          })}
          {yukleniyor && (
            <div style={{ alignSelf: "flex-start", fontSize: "13px", color: "var(--text-muted)", padding: "6px 12px" }}>
              Asistan yazıyor...
            </div>
          )}
          <div ref={mesajSonuRef} />
        </div>

        <form onSubmit={mesajGonder} style={{ display: "flex", gap: "10px", padding: "12px 16px", borderTop: "1px solid var(--border)", background: "#fff" }}>
          <input
            type="text"
            className="input-field"
            placeholder="Duygularını veya aklındakileri yazabilirsin..."
            value={girdi}
            onChange={(e) => setGirdi(e.target.value)}
            disabled={yukleniyor}
          />
          <button type="submit" disabled={yukleniyor} className="btn btn-primary" style={{ padding: "0 20px" }}>
            Gönder
          </button>
        </form>
      </div>
    </div>
  );
}
