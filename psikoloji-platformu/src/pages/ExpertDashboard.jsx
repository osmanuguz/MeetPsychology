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
      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>Uzman Paneli</h3>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Yeterlilik Sınavı Puanı: <strong style={{ color: "var(--success-text)" }}>{userData.sinavPuani ?? "-"} / 100</strong> • Danışan kabulüne açıksınız.
          </p>
        </div>
        <button onClick={randevulariGetir} className="btn btn-secondary">
          Randevuları Yenile
        </button>
      </div>

      {hata && <div className="alert-error">{hata}</div>}

      <section style={{ marginTop: "20px" }}>
        <h4 className="section-title" style={{ marginBottom: "12px" }}>Gelen Randevu Talepleri</h4>
        {randevular.length === 0 ? (
          <div className="card" style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            Henüz gelen randevu talebi yok.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Danışan</th>
                  <th>Tarih / Saat</th>
                  <th>Not</th>
                  <th>Durum</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {randevular.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 700 }}>{r.danisanAdi}</td>
                    <td>{r.tarih} — {r.saat}</td>
                    <td>{r.not || "-"}</td>
                    <td>
                      <span className={`status-pill status-${r.status}`}>
                        {durumEtiketi[r.status] || r.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {r.status !== "onaylandi" && (
                          <button onClick={() => randevuDurumGuncelle(r.id, "onaylandi")} className="btn btn-success btn-sm">
                            Onayla
                          </button>
                        )}
                        {r.status === "onaylandi" && (
                          <button onClick={() => setAktifSeans(r)} className="btn btn-primary btn-sm">
                            Seans Odasına Gir
                          </button>
                        )}
                        {r.status !== "iptal" && (
                          <button onClick={() => randevuDurumGuncelle(r.id, "iptal")} className="btn btn-danger btn-sm">
                            İptal Et
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <MediaPermissionCheck />
    </div>
  );
}
