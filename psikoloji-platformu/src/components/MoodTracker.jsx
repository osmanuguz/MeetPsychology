import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";

const DUYGU_SECENEKLERI = [
  { puan: 1, emoji: "😞", etiket: "Çok Kötü", renk: "#b92538" },
  { puan: 2, emoji: "😕", etiket: "Durgun", renk: "#c86a24" },
  { puan: 3, emoji: "😐", etiket: "Normal", renk: "#9a7b24" },
  { puan: 4, emoji: "🙂", etiket: "İyi", renk: "#2c7a4b" },
  { puan: 5, emoji: "😄", etiket: "Harika", renk: "#1b6b3a" },
];

export default function MoodTracker() {
  const { user, userData } = useAuth();
  const bugunStr = new Date().toLocaleDateString("sv-SE");

  const [kayitlar, setKayitlar] = useState([]);
  const [secilenPuan, setSecilenPuan] = useState(4);
  const [notMetni, setNotMetni] = useState("");
  const [uzmanlaPaylas, setUzmanlaPaylas] = useState(true);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [gecmisAcik, setGecmisAcik] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "moodLogs"), where("danisanId", "==", user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        liste.sort((a, b) => (b.tarih || "").localeCompare(a.tarih || ""));
        setKayitlar(liste);

        const bugunku = liste.find((item) => item.tarih === bugunStr);
        if (bugunku) {
          setSecilenPuan(bugunku.puan || 4);
          setNotMetni(bugunku.not || "");
          setUzmanlaPaylas(bugunku.uzmanlaPaylas !== false);
        }
      },
      (err) => {
        setHata("Duygu durumu geçmişi yüklenemedi: " + err.message);
      }
    );
    return () => unsub();
  }, [user.uid, bugunStr]);

  async function kaydiGonder(e) {
    e.preventDefault();
    setKaydediliyor(true);
    setMesaj("");
    setHata("");

    const secenek = DUYGU_SECENEKLERI.find((d) => d.puan === secilenPuan) || DUYGU_SECENEKLERI[3];

    try {
      const docRef = doc(db, "moodLogs", `${user.uid}_${bugunStr}`);
      await setDoc(
        docRef,
        {
          danisanId: user.uid,
          danisanAdi: userData?.adSoyad || "",
          tarih: bugunStr,
          puan: secenek.puan,
          emoji: secenek.emoji,
          etiket: secenek.etiket,
          not: notMetni.trim(),
          uzmanlaPaylas,
          guncellenmeTarihi: serverTimestamp(),
        },
        { merge: true }
      );
      setMesaj("Bugünkü duygu durumunuz kaydedildi.");
    } catch (err) {
      setHata("Duygu durumu kaydedilemedi: " + err.message);
    } finally {
      setKaydediliyor(false);
    }
  }

  const sonYediGun = kayitlar.slice(0, 7);
  const grafikVerisi = [...kayitlar.slice(0, 14)].reverse();
  const haftalikOrtalama =
    sonYediGun.length > 0
      ? (sonYediGun.reduce((acc, item) => acc + Number(item.puan || 0), 0) / sonYediGun.length).toFixed(1)
      : null;

  return (
    <section className="card" style={{ marginBottom: "26px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "14px",
        }}
      >
        <div>
          <h3 className="section-title" style={{ fontSize: "17px", marginBottom: "3px" }}>
            Günlük Duygu Durumu Takibi
          </h3>
          <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
            Bugün nasıl hissediyorsun? ({bugunStr})
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {haftalikOrtalama && (
            <span className="score-tag" style={{ background: "var(--bg-accent-soft)", color: "var(--primary)" }}>
              Son {sonYediGun.length} Gün Ort: {haftalikOrtalama} / 5
            </span>
          )}
          {kayitlar.length > 0 && (
            <button
              type="button"
              onClick={() => setGecmisAcik((prev) => !prev)}
              className="btn btn-secondary btn-sm"
            >
              {gecmisAcik ? "Geçmişi Gizle" : `Geçmiş (${kayitlar.length})`}
            </button>
          )}
        </div>
      </div>

      {mesaj && <div className="alert-success">{mesaj}</div>}
      {hata && <div className="alert-error">{hata}</div>}

      <form onSubmit={kaydiGonder} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(105px, 1fr))", gap: "8px" }}>
          {DUYGU_SECENEKLERI.map((d) => {
            const secili = secilenPuan === d.puan;
            return (
              <button
                key={d.puan}
                type="button"
                onClick={() => setSecilenPuan(d.puan)}
                className={secili ? "btn btn-primary" : "btn btn-secondary"}
                style={{
                  flexDirection: "column",
                  padding: "10px 8px",
                  gap: "4px",
                  borderColor: secili ? "var(--primary)" : undefined,
                }}
              >
                <span style={{ fontSize: "20px", lineHeight: 1 }}>{d.emoji}</span>
                <span style={{ fontSize: "12px" }}>{d.etiket}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="text"
            className="input-field"
            placeholder="Bugün seni etkileyen kısa bir not ekleyebilirsin (isteğe bağlı)..."
            value={notMetni}
            onChange={(e) => setNotMetni(e.target.value)}
            style={{ flex: 1, minWidth: "220px" }}
          />
          <button type="submit" disabled={kaydediliyor} className="btn btn-primary">
            {kaydediliyor ? "Kaydediliyor..." : "Bugünü Kaydet"}
          </button>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "12.5px",
            color: "var(--text-muted)",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={uzmanlaPaylas}
            onChange={(e) => setUzmanlaPaylas(e.target.checked)}
          />
          <span>Uzmanımla paylaş (işaretliyse randevu aldığınız uzman seans öncesi bu özeti görebilir)</span>
        </label>
      </form>

      {/* Son 7 Günlük Görsel Özet */}
      {sonYediGun.length > 0 && (
        <div
          className="card-soft"
          style={{
            marginTop: "16px",
            padding: "14px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)" }}>
            Son {sonYediGun.length} Günlük Özet
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {[...sonYediGun].reverse().map((item) => {
              const sec = DUYGU_SECENEKLERI.find((d) => d.puan === item.puan) || DUYGU_SECENEKLERI[2];
              return (
                <div
                  key={item.id}
                  title={item.not || sec.etiket}
                  style={{
                    flex: "1 1 82px",
                    minWidth: "78px",
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    padding: "8px 6px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: "20px", lineHeight: 1.2 }}>{item.emoji || sec.emoji}</div>
                  <div style={{ fontSize: "11.5px", fontWeight: 700, color: sec.renk, marginTop: "3px" }}>
                    {item.puan}/5
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                    {(item.tarih || "").slice(5)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Son 14 Kayıt SVG Duygu Durumu Trend Grafiği */}
      {grafikVerisi.length >= 2 && (
        <div
          className="card-soft"
          style={{
            marginTop: "14px",
            padding: "14px",
          }}
        >
          <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "8px" }}>
            Duygu Durumu Trend Grafiği (Son {grafikVerisi.length} Kayıt)
          </div>
          {(() => {
            const W = 520;
            const H = 135;
            const padX = 28;
            const padY = 16;
            const innerW = W - padX * 2;
            const innerH = H - padY * 2;
            const noktalar = grafikVerisi.map((item, idx) => {
              const x = padX + (idx / (grafikVerisi.length - 1)) * innerW;
              const y = padY + ((5 - Number(item.puan || 3)) / 4) * innerH;
              return { x, y, item };
            });
            const polyStr = noktalar.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
            const areaStr = `${padX},${H - padY} ${polyStr} ${(W - padX).toFixed(1)},${H - padY}`;

            return (
              <svg
                viewBox={`0 0 ${W} ${H}`}
                style={{ width: "100%", height: "135px", display: "block", overflow: "visible" }}
                role="img"
                aria-label="Duygu durumu trend grafiği"
              >
                {[1, 2, 3, 4, 5].map((seviye) => {
                  const y = padY + ((5 - seviye) / 4) * innerH;
                  return (
                    <g key={seviye}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={W - padX}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                      <text x={8} y={y + 4} fontSize="10" fill="var(--text-muted)">
                        {seviye}
                      </text>
                    </g>
                  );
                })}
                <polygon points={areaStr} fill="var(--primary)" opacity="0.1" />
                <polyline
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polyStr}
                />
                {noktalar.map((p, i) => (
                  <g key={p.item.id || i}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="4.5"
                      fill="var(--bg-surface)"
                      stroke="var(--primary)"
                      strokeWidth="2.5"
                    >
                      <title>{`${p.item.tarih}: ${p.item.puan}/5 (${p.item.etiket || ""})${p.item.not ? " — " + p.item.not : ""}`}</title>
                    </circle>
                  </g>
                ))}
              </svg>
            );
          })()}
        </div>
      )}

      {/* Detaylı Geçmiş Listesi */}
      {gecmisAcik && kayitlar.length > 0 && (
        <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
          {kayitlar.slice(0, 14).map((item) => (
            <div
              key={item.id}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "10px",
                padding: "10px 12px",
                background: "var(--bg-surface)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
                fontSize: "13px",
              }}
            >
              <div>
                <strong>{item.tarih}</strong> — {item.emoji} {item.etiket} ({item.puan}/5)
                {item.not && (
                  <div style={{ fontSize: "12.5px", color: "var(--text-muted)", marginTop: "3px" }}>
                    “{item.not}”
                  </div>
                )}
              </div>
              <span
                className="status-pill"
                style={{
                  background: item.uzmanlaPaylas !== false ? "var(--info-bg)" : "var(--bg-soft)",
                  color: item.uzmanlaPaylas !== false ? "var(--info-text)" : "var(--text-muted)",
                }}
              >
                {item.uzmanlaPaylas !== false ? "Uzmanla Paylaşılıyor" : "Sadece Bana Özel"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
