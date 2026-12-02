import { useEffect, useState } from "react";
import { collection, query, where, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import MediaPermissionCheck from "../components/MediaPermissionCheck";
import SessionRoom from "./SessionRoom";

export default function ExpertDashboard() {
  const { user, userData } = useAuth();
  const [randevular, setRandevular] = useState([]);
  const [aktifSeans, setAktifSeans] = useState(null);
  const [hata, setHata] = useState("");

  async function randevulariGetir() {
    setHata("");
    try {
      const q = query(collection(db, "appointments"), where("uzmanId", "==", user.uid));
      const snap = await getDocs(q);
      const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      liste.sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));
      setRandevular(liste);
    } catch (err) {
      setHata("Randevular yüklenemedi: " + err.message);
    }
  }

  async function randevuDurumGuncelle(id, yeniDurum) {
    try {
      await updateDoc(doc(db, "appointments", id), { status: yeniDurum });
      await randevulariGetir();
    } catch (err) {
      setHata("Randevu güncellenemedi: " + err.message);
    }
  }

  useEffect(() => {
    randevulariGetir();
  }, []);

  if (aktifSeans) {
    return <SessionRoom randevu={aktifSeans} kapat={() => setAktifSeans(null)} />;
  }

  const durumEtiketi = {
    bekliyor: "Onay Bekliyor",
    onaylandi: "Onaylandı",
    iptal: "İptal Edildi",
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div>
          <h3 style={{ marginBottom: "4px" }}>Uzman Paneli (Onaylı)</h3>
          <p style={{ margin: 0, fontSize: "13px", color: "#2e7d32" }}>
            Yeterlilik Sınavı Puanı: <strong>{userData.sinavPuani ?? "-"} / 100</strong> — Danışan kabulüne açıksınız.
          </p>
        </div>
        <button onClick={randevulariGetir} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Randevuları Yenile
        </button>
      </div>

      {hata && <p style={{ color: "crimson" }}>{hata}</p>}

      <section style={{ marginTop: "20px", marginBottom: "28px" }}>
        <h4>Gelen Randevu Talepleri</h4>
        {randevular.length === 0 ? (
          <p style={{ fontSize: "14px", color: "#555" }}>Henüz gelen randevu talebi yok.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
            <thead>
              <tr style={{ background: "#f2f2f2", textAlign: "left" }}>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Danışan</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Tarih / Saat</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Not</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>Durum</th>
                <th style={{ padding: "10px", border: "1px solid #ddd" }}>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {randevular.map((r) => (
                <tr key={r.id}>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>{r.danisanAdi}</td>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>{r.tarih} — {r.saat}</td>
                  <td style={{ padding: "10px", border: "1px solid #ddd" }}>{r.not || "-"}</td>
                  <td style={{ padding: "10px", border: "1px solid #ddd", fontWeight: "bold" }}>
                    {durumEtiketi[r.status] || r.status}
                  </td>
                  <td style={{ padding: "10px", border: "1px solid #ddd", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {r.status !== "onaylandi" && (
                      <button
                        onClick={() => randevuDurumGuncelle(r.id, "onaylandi")}
                        style={{ padding: "6px 10px", cursor: "pointer", background: "#2e7d32", color: "#fff", border: "none", borderRadius: "4px" }}
                      >
                        Onayla
                      </button>
                    )}
                    {r.status === "onaylandi" && (
                      <button
                        onClick={() => setAktifSeans(r)}
                        style={{ padding: "6px 12px", cursor: "pointer", background: "#1565c0", color: "#fff", border: "none", borderRadius: "4px", fontWeight: "bold" }}
                      >
                        Seans Odasına Gir
                      </button>
                    )}
                    {r.status !== "iptal" && (
                      <button
                        onClick={() => randevuDurumGuncelle(r.id, "iptal")}
                        style={{ padding: "6px 10px", cursor: "pointer", background: "#c62828", color: "#fff", border: "none", borderRadius: "4px" }}
                      >
                        İptal Et
                      </button>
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
