import { useState } from "react";
import { useAuth } from "../context/AuthContext";

export default function ProfileModal({ acik, kapat }) {
  const { user, userData, updateProfile } = useAuth();
  const isUzman = userData?.role === "uzman";

  const [adSoyad, setAdSoyad] = useState(userData?.adSoyad || "");
  const [uzmanlik, setUzmanlik] = useState(userData?.uzmanlik || "");
  const [biyografi, setBiyografi] = useState(userData?.biyografi || "");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");

  if (!acik || !userData) return null;

  async function handleKaydet(e) {
    e.preventDefault();
    setMesaj("");
    setHata("");

    const temizAd = adSoyad.trim();
    if (!temizAd) {
      setHata("Ad Soyad alanı boş bırakılamaz.");
      return;
    }
    if (isUzman && !uzmanlik.trim()) {
      setHata("Ünvan / Uzmanlık alanı boş bırakılamaz.");
      return;
    }

    setKaydediliyor(true);
    try {
      const payload = { adSoyad: temizAd };
      if (isUzman) {
        payload.uzmanlik = uzmanlik.trim();
        payload.biyografi = biyografi.trim();
      }
      await updateProfile(payload);
      setMesaj("Profil bilgileriniz güncellendi.");
    } catch (err) {
      setHata("Profil güncellenemedi: " + err.message);
    } finally {
      setKaydediliyor(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(31, 23, 26, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1200,
        padding: "16px",
      }}
    >
      <div className="card" style={{ maxWidth: "500px", width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
          <div>
            <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
              Profil Bilgilerim
            </h3>
            <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
              {user?.email || userData.email}
            </p>
          </div>
          <button type="button" onClick={kapat} className="btn btn-secondary btn-sm">
            Kapat
          </button>
        </div>

        {mesaj && <div className="alert-success">{mesaj}</div>}
        {hata && <div className="alert-error">{hata}</div>}

        <form onSubmit={handleKaydet} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <label style={{ fontSize: "13px", fontWeight: 600 }}>
            Ad Soyad
            <input
              type="text"
              className="input-field"
              value={adSoyad}
              onChange={(e) => setAdSoyad(e.target.value)}
              required
              style={{ marginTop: "5px" }}
            />
          </label>

          {isUzman && (
            <>
              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Ünvan / Uzmanlık Alanı
                <input
                  type="text"
                  className="input-field"
                  placeholder="Örn: Klinik Psikolog, Aile Danışmanı, PDR"
                  value={uzmanlik}
                  onChange={(e) => setUzmanlik(e.target.value)}
                  required
                  style={{ marginTop: "5px" }}
                />
              </label>

              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Kısa Biyografi (Danışanlara Görünür)
                <textarea
                  rows={4}
                  className="textarea-field"
                  placeholder="Eğitiminiz, çalışma alanlarınız ve terapi yaklaşımınız hakkında kısa bir tanıtım yazın..."
                  value={biyografi}
                  onChange={(e) => setBiyografi(e.target.value)}
                  style={{ marginTop: "5px" }}
                />
              </label>
            </>
          )}

          <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "6px" }}>
            <button type="button" onClick={kapat} className="btn btn-secondary">
              Vazgeç
            </button>
            <button type="submit" disabled={kaydediliyor} className="btn btn-primary">
              {kaydediliyor ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
