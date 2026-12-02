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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h3>Admin Paneli — Uzman Başvuruları (85+ Otomatik Onay)</h3>
        <button onClick={uzmanlariGetir} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Listeyi Yenile
        </button>
      </div>

      {hata && <p style={{ color: "crimson" }}>{hata}</p>}

      {yukleniyor ? (
        <p>Yükleniyor...</p>
      ) : uzmanlar.length === 0 ? (
        <p>Henüz kayıtlı uzman başvurusu yok.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
          <thead>
            <tr style={{ background: "#f2f2f2", textAlign: "left" }}>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>Ad Soyad</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>Uzmanlık</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>E-posta</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>Sınav Puanı</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>Durum</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {uzmanlar.map((u) => (
              <tr key={u.id}>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>{u.adSoyad}</td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>{u.uzmanlik || "-"}</td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>{u.email}</td>
                <td style={{ padding: "10px", border: "1px solid #ddd", fontWeight: "bold" }}>
                  {u.sinavPuani !== null && u.sinavPuani !== undefined ? `${u.sinavPuani} / 100` : "Girmedi"}
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  {durumEtiketi[u.status] || u.status}
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {u.status !== "aktif" && (
                    <button
                      onClick={() => durumGuncelle(u.id, "aktif")}
                      style={{ padding: "6px 10px", cursor: "pointer", background: "#2e7d32", color: "#fff", border: "none", borderRadius: "4px" }}
                    >
                      Manuel Onayla
                    </button>
                  )}
                  {u.status !== "reddedildi" && (
                    <button
                      onClick={() => durumGuncelle(u.id, "reddedildi")}
                      style={{ padding: "6px 10px", cursor: "pointer", background: "#c62828", color: "#fff", border: "none", borderRadius: "4px" }}
                    >
                      Askıya Al / Reddet
                    </button>
                  )}
                  {u.status !== "sinav_bekliyor" && (
                    <button
                      onClick={() => durumGuncelle(u.id, "sinav_bekliyor")}
                      style={{ padding: "6px 10px", cursor: "pointer" }}
                    >
                      Sınav Hakkı Tanı
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
