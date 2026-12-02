import { useEffect, useState } from "react";
import { collection, query, where, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function AdminPanel() {
  const [uzmanlar, setUzmanlar] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");

  async function uzmanlariGetir() {
    setYukleniyor(true);
    setHata("");
    try {
      const q = query(collection(db, "users"), where("role", "==", "uzman"));
      const snapshot = await getDocs(q);
      const liste = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setUzmanlar(liste);
    } catch (err) {
      setHata("Uzmanlar yüklenemedi: " + err.message);
    } finally {
      setYukleniyor(false);
    }
  }

  async function durumGuncelle(uid, yeniDurum) {
    try {
      const guncelleme = { status: yeniDurum };
      if (yeniDurum === "sinav_bekliyor") {
        guncelleme.sinavPuani = null;
      }
      await updateDoc(doc(db, "users", uid), guncelleme);
      await uzmanlariGetir();
    } catch (err) {
      setHata("Durum güncellenemedi: " + err.message);
    }
  }

  useEffect(() => {
    uzmanlariGetir();
  }, []);

  const durumEtiketi = {
    sinav_bekliyor: "Sınav Bekliyor",
    onay_bekliyor: "Onay Bekliyor",
    aktif: "Onaylı (Aktif)",
    reddedildi: "Baraj Altı / Reddedildi",
  };

  return (
    <div>
      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>Uzman Başvuruları</h3>
          <p className="page-subtitle" style={{ margin: 0 }}>85+ puan otomatik onaylanır; dilerseniz buradan manuel işlem yapabilirsiniz.</p>
        </div>
        <button onClick={uzmanlariGetir} className="btn btn-secondary">
          Listeyi Yenile
        </button>
      </div>

      {hata && <div className="alert-error">{hata}</div>}

      {yukleniyor ? (
        <div className="card">Yükleniyor...</div>
      ) : uzmanlar.length === 0 ? (
        <div className="card" style={{ color: "var(--text-muted)" }}>Henüz kayıtlı uzman başvurusu yok.</div>
      ) : (
        <div className="table-wrap">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Ad Soyad</th>
                <th>Uzmanlık</th>
                <th>E-posta</th>
                <th>Sınav Puanı</th>
                <th>Durum</th>
                <th>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {uzmanlar.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 700 }}>{u.adSoyad}</td>
                  <td>{u.uzmanlik || "-"}</td>
                  <td>{u.email}</td>
                  <td style={{ fontWeight: 700 }}>
                    {u.sinavPuani !== null && u.sinavPuani !== undefined ? `${u.sinavPuani} / 100` : "Girmedi"}
                  </td>
                  <td>
                    <span className={`status-pill status-${u.status}`}>
                      {durumEtiketi[u.status] || u.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {u.status !== "aktif" && (
                        <button onClick={() => durumGuncelle(u.id, "aktif")} className="btn btn-success btn-sm">
                          Manuel Onayla
                        </button>
                      )}
                      {u.status !== "reddedildi" && (
                        <button onClick={() => durumGuncelle(u.id, "reddedildi")} className="btn btn-danger btn-sm">
                          Reddet
                        </button>
                      )}
                      {u.status !== "sinav_bekliyor" && (
                        <button onClick={() => durumGuncelle(u.id, "sinav_bekliyor")} className="btn btn-secondary btn-sm">
                          Sınav Hakkı Tanı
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
    </div>
  );
}
