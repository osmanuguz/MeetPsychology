import { useEffect, useState } from "react";
import { collection, query, where, getDocs, addDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import MediaPermissionCheck from "../components/MediaPermissionCheck";
import SessionRoom from "./SessionRoom";
import AiSupportChat from "./AiSupportChat";

export default function ClientDashboard() {
  const { user, userData } = useAuth();
  const [uzmanlar, setUzmanlar] = useState([]);
  const [randevular, setRandevular] = useState([]);
  const [seciliUzman, setSeciliUzman] = useState(null);
  const [aktifSeans, setAktifSeans] = useState(null);
  const [aiAcik, setAiAcik] = useState(false);
  const [tarih, setTarih] = useState("");
  const [saat, setSaat] = useState("");
  const [notMetni, setNotMetni] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");

  async function verileriYukle() {
    try {
      const uzmanQ = query(
        collection(db, "users"),
        where("role", "==", "uzman"),
        where("status", "==", "aktif")
      );
      const uzmanSnap = await getDocs(uzmanQ);
      setUzmanlar(uzmanSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

      const randevuQ = query(
        collection(db, "appointments"),
        where("danisanId", "==", user.uid)
      );
      const randevuSnap = await getDocs(randevuQ);
      const liste = randevuSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      liste.sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));
      setRandevular(liste);
    } catch (err) {
      setHata("Veriler yüklenemedi: " + err.message);
    }
  }

  useEffect(() => {
    verileriYukle();
  }, []);

  if (aktifSeans) {
    return <SessionRoom randevu={aktifSeans} kapat={() => setAktifSeans(null)} />;
  }

  if (aiAcik) {
    return <AiSupportChat kapat={() => setAiAcik(false)} />;
  }

  async function randevuOlustur(e) {
    e.preventDefault();
    setMesaj("");
    setHata("");

    if (!seciliUzman || !tarih || !saat) {
      setHata("Lütfen uzman, tarih ve saat seçin.");
      return;
    }

    try {
      await addDoc(collection(db, "appointments"), {
        danisanId: user.uid,
        danisanAdi: userData.adSoyad,
        uzmanId: seciliUzman.id,
        uzmanAdi: seciliUzman.adSoyad,
        uzmanlik: seciliUzman.uzmanlik || "",
        tarih,
        saat,
        not: notMetni.trim(),
        status: "bekliyor",
        olusturulmaTarihi: new Date().toISOString(),
      });

      setMesaj(`${seciliUzman.adSoyad} için randevu talebiniz oluşturuldu.`);
      setSeciliUzman(null);
      setTarih("");
      setSaat("");
      setNotMetni("");
      await verileriYukle();
    } catch (err) {
      setHata("Randevu oluşturulamadı: " + err.message);
    }
  }

  const durumEtiketi = {
    bekliyor: "Uzman Onayı Bekliyor",
    onaylandi: "Onaylandı",
    iptal: "İptal / Reddedildi",
  };

  return (
    <div>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px",
        padding: "16px 20px", background: "#f4f8ff", border: "1px solid #cce0ff", borderRadius: "8px", marginBottom: "24px"
      }}>
        <div>
          <h4 style={{ margin: "0 0 4px 0" }}>Bir insanla konuşmaya henüz hazır değil misin?</h4>
          <p style={{ margin: 0, fontSize: "13px", color: "#444" }}>
            7/24 aktif Yapay Zeka Destek Asistanı ile yargılanmadan sohbet edebilir, içini dökebilirsin.
          </p>
        </div>
        <button
          onClick={() => setAiAcik(true)}
          style={{ padding: "10px 18px", cursor: "pointer", background: "#1565c0", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}
        >
          Yapay Zeka ile Konuş
        </button>
      </div>

      <h3>Danışan Paneli</h3>

      {mesaj && <p style={{ color: "green", fontWeight: "bold" }}>{mesaj}</p>}
      {hata && <p style={{ color: "crimson" }}>{hata}</p>}

      <section style={{ marginBottom: "28px" }}>
        <h4>Onaylı Psikologlar ve Uzmanlar</h4>
        {uzmanlar.length === 0 ? (
          <p style={{ fontSize: "14px", color: "#555" }}>Şu an aktif/onaylı uzman bulunmuyor.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "14px" }}>
            {uzmanlar.map((u) => (
              <div key={u.id} style={{ border: "1px solid #ddd", borderRadius: "8px", padding: "16px" }}>
                <strong>{u.adSoyad}</strong>
                <p style={{ margin: "6px 0", fontSize: "13px", color: "#555" }}>{u.uzmanlik || "Uzman"}</p>
                <p style={{ margin: "6px 0", fontSize: "12px", color: "#2e7d32" }}>
                  Yeterlilik Puanı: {u.sinavPuani ?? "-"} / 100
                </p>
                <button
                  onClick={() => {
                    setSeciliUzman(u);
                    setMesaj("");
                    setHata("");
                  }}
                  style={{ marginTop: "8px", padding: "8px 14px", cursor: "pointer" }}
                >
                  Randevu Al
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {seciliUzman && (
        <section style={{ border: "1px solid #0066cc", borderRadius: "8px", padding: "18px", maxWidth: "460px", marginBottom: "28px", background: "#f9fbff" }}>
          <h4 style={{ marginTop: 0 }}>{seciliUzman.adSoyad} — Randevu Talebi</h4>
          <form onSubmit={randevuOlustur} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <label style={{ fontSize: "13px" }}>
              Tarih:
              <input
                type="date"
                value={tarih}
                onChange={(e) => setTarih(e.target.value)}
                required
                style={{ display: "block", width: "100%", marginTop: "4px", padding: "6px" }}
              />
            </label>
            <label style={{ fontSize: "13px" }}>
              Saat:
              <input
                type="time"
                value={saat}
                onChange={(e) => setSaat(e.target.value)}
                required
                style={{ display: "block", width: "100%", marginTop: "4px", padding: "6px" }}
              />
            </label>
            <label style={{ fontSize: "13px" }}>
              Kısa Not (İsteğe bağlı):
              <textarea
                rows={3}
                placeholder="Görüşmek istediğiniz konu hakkında kısa bilgi..."
                value={notMetni}
                onChange={(e) => setNotMetni(e.target.value)}
                style={{ display: "block", width: "100%", marginTop: "4px", padding: "6px" }}
              />
            </label>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="submit" style={{ padding: "8px 16px", cursor: "pointer", fontWeight: "bold" }}>
                Randevuyu Gönder
              </button>
              <button type="button" onClick={() => setSeciliUzman(null)} style={{ padding: "8px 14px", cursor: "pointer" }}>
                Vazgeç
              </button>
            </div>
          </form>
        </section>
      )}

      <section style={{ marginBottom: "28px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <h4 style={{ margin: 0 }}>Randevularım</h4>
          <button onClick={verileriYukle} style={{ padding: "6px 12px", cursor: "pointer" }}>
            Yenile
          </button>
        </div>
        {randevular.length === 0 ? (
          <p style={{ fontSize: "14px", color: "#555" }}>Henüz bir randevunuz yok.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
            <thead>
              <tr style={{ background: "#f2f2f2", textAlign: "left" }}>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Uzman</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Tarih / Saat</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Not</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Durum</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Seans</th>
              </tr>
            </thead>
            <tbody>
              {randevular.map((r) => (
                <tr key={r.id}>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>{r.uzmanAdi}</td>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>{r.tarih} — {r.saat}</td>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>{r.not || "-"}</td>
                  <td style={{ padding: "10px", border: "1px solid #ddd", fontWeight: "bold" }}>
                    {durumEtiketi[r.status] || r.status}
                  </td>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                    {r.status === "onaylandi" ? (
                      <button
                        onClick={() => setAktifSeans(r)}
                        style={{ padding: "6px 12px", cursor: "pointer", background: "#1565c0", color: "#fff", border: "none", borderRadius: "4px", fontWeight: "bold" }}
                      >
                        Seans Odasına Gir
                      </button>
                    ) : (
                      <span style={{ fontSize: "12px", color: "#888" }}>-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <MediaPermissionCheck />
    </div>
  );
}
