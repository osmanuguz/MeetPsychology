import { useEffect, useRef, useState } from "react";

function randevuTarihineCevir(r) {
  if (!r?.tarih || !r?.saat) return null;
  const d = new Date(`${r.tarih}T${r.saat}:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function kalanSureMetni(farkMs) {
  if (farkMs <= 0) return "Seans saati geldi!";
  const toplamDk = Math.ceil(farkMs / 60000);
  if (toplamDk < 60) return `${toplamDk} dakika kaldı`;
  const saat = Math.floor(toplamDk / 60);
  const dk = toplamDk % 60;
  if (saat < 24) return dk > 0 ? `${saat} saat ${dk} dk kaldı` : `${saat} saat kaldı`;
  const gun = Math.floor(saat / 24);
  const kalanSaat = saat % 24;
  return kalanSaat > 0 ? `${gun} gün ${kalanSaat} saat kaldı` : `${gun} gün kaldı`;
}

export default function UpcomingSessionBanner({ randevular = [], isUzman = false, onSeansaGir }) {
  const [simdi, setSimdi] = useState(() => Date.now());
  const [hatirlaticiAcik, setHatirlaticiAcik] = useState(
    () => typeof Notification !== "undefined" && Notification.permission === "granted"
  );
  const bildirilenIdRef = useRef(new Set());

  useEffect(() => {
    const id = setInterval(() => setSimdi(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Onaylanmış ve henüz bitmemiş (başlangıcından en fazla 50 dk geçmiş) en yakın randevuyu bul
  const enYakin = randevular
    .filter((r) => r.status === "onaylandi")
    .map((r) => ({ randevu: r, zaman: randevuTarihineCevir(r) }))
    .filter((item) => item.zaman && item.zaman.getTime() >= simdi - 50 * 60 * 1000)
    .sort((a, b) => a.zaman.getTime() - b.zaman.getTime())[0];

  // 15 dakika veya daha az kaldığında tarayıcı bildirimi gönder
  useEffect(() => {
    if (!hatirlaticiAcik || !enYakin || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;

    const farkMs = enYakin.zaman.getTime() - simdi;
    if (farkMs <= 15 * 60 * 1000 && farkMs >= -5 * 60 * 1000) {
      if (!bildirilenIdRef.current.has(enYakin.randevu.id)) {
        bildirilenIdRef.current.add(enYakin.randevu.id);
        const kisi = isUzman ? enYakin.randevu.danisanAdi : enYakin.randevu.uzmanAdi;
        try {
          new Notification("MeetPsychology Seans Hatırlatıcısı", {
            body: `${kisi} ile seansınız yaklaşıyor (${enYakin.randevu.saat}).`,
            icon: "/icon.svg",
          });
        } catch {
          // Tarayıcı kısıtı varsa sessizce geç
        }
      }
    }
  }, [hatirlaticiAcik, enYakin, simdi, isUzman]);

  async function hatirlaticiIzinIste() {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "granted") {
      setHatirlaticiAcik(true);
      return;
    }
    const izin = await Notification.requestPermission();
    if (izin === "granted") {
      setHatirlaticiAcik(true);
    }
  }

  if (!enYakin) return null;

  const { randevu, zaman } = enYakin;
  const farkMs = zaman.getTime() - simdi;
  const karsiKisi = isUzman ? randevu.danisanAdi : randevu.uzmanAdi;
  const cokYakin = farkMs <= 15 * 60 * 1000;

  return (
    <div
      className="card"
      style={{
        marginBottom: "22px",
        borderColor: cokYakin ? "var(--primary)" : "var(--border-strong)",
        background: cokYakin ? "var(--bg-accent-soft)" : "var(--bg-surface)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "14px",
        flexWrap: "wrap",
        padding: "16px 20px",
      }}
    >
      <div>
        <div style={{ fontSize: "12px", fontWeight: 800, color: "var(--primary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          ⏱️ Yaklaşan Onaylı Seansınız • {kalanSureMetni(farkMs)}
        </div>
        <div style={{ fontSize: "15.5px", fontWeight: 700, marginTop: "4px" }}>
          {karsiKisi} — {randevu.tarih} saat {randevu.saat}
        </div>
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
        {typeof Notification !== "undefined" && !hatirlaticiAcik && (
          <button
            type="button"
            onClick={hatirlaticiIzinIste}
            className="btn btn-secondary btn-sm"
          >
            🔔 Hatırlatıcı Aç
          </button>
        )}
        <button
          type="button"
          onClick={() => onSeansaGir(randevu)}
          className="btn btn-primary btn-sm"
        >
          Seans Odasına Gir
        </button>
      </div>
    </div>
  );
}
