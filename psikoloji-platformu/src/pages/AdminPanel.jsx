import { useEffect, useState } from "react";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function AdminPanel() {
  const [kullanicilar, setKullanicilar] = useState([]);
  const [randevular, setRandevular] = useState([]);
  const [aktifSekme, setAktifSekme] = useState("uzmanlar");
  const [arama, setArama] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");

  async function verileriGetir() {
    setYukleniyor(true);
    setHata("");
    try {
      const [userSnap, apptSnap] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "appointments")),
      ]);

      const uListe = userSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const rListe = apptSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      rListe.sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));

      setKullanicilar(uListe);
      setRandevular(rListe);
    } catch (err) {
      setHata("Yönetim verileri yüklenemedi: " + err.message);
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
      await verileriGetir();
    } catch (err) {
      setHata("Durum güncellenemedi: " + err.message);
    }
  }

  async function randevuIptalEt(id) {
    try {
      await updateDoc(doc(db, "appointments", id), {
        status: "iptal",
        iptalEden: "admin",
      });
      await verileriGetir();
    } catch (err) {
      setHata("Randevu iptal edilemedi: " + err.message);
    }
  }

  useEffect(() => {
    verileriGetir();
  }, []);

  const danisanlar = kullanicilar.filter((u) => u.role === "danisan");
  const uzmanlar = kullanicilar.filter((u) => u.role === "uzman");
  const aktifUzmanSayisi = uzmanlar.filter((u) => u.status === "aktif").length;

  const onayliRandevuSayisi = randevular.filter((r) => r.status === "onaylandi").length;
  const bekleyenRandevuSayisi = randevular.filter((r) => r.status === "bekliyor").length;
  const iptalRandevuSayisi = randevular.filter((r) => r.status === "iptal").length;

  const puanliRandevular = randevular.filter((r) => Number(r.danisanPuani) > 0);
  const genelOrtalama =
    puanliRandevular.length > 0
      ? (
          puanliRandevular.reduce((acc, r) => acc + Number(r.danisanPuani), 0) /
          puanliRandevular.length
        ).toFixed(1)
      : "-";

  const durumEtiketi = {
    sinav_bekliyor: "Sınav Bekliyor",
    onay_bekliyor: "Onay Bekliyor",
    aktif: "Onaylı (Aktif)",
    reddedildi: "Baraj Altı / Reddedildi",
  };

  const randevuDurumEtiketi = {
    bekliyor: "Bekliyor",
    onaylandi: "Onaylandı",
    iptal: "İptal",
  };

  const temizArama = arama.trim().toLowerCase();
  const filtrelenmisUzmanlar = uzmanlar.filter((u) => {
    if (!temizArama) return true;
    return `${u.adSoyad || ""} ${u.uzmanlik || ""} ${u.email || ""}`
      .toLowerCase()
      .includes(temizArama);
  });

  const filtrelenmisRandevular = randevular.filter((r) => {
    if (!temizArama) return true;
    return `${r.danisanAdi || ""} ${r.uzmanAdi || ""} ${r.tarih || ""}`
      .toLowerCase()
      .includes(temizArama);
  });

  return (
    <div>
      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>Yönetici Paneli & İstatistikler</h3>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Platform genel özeti, uzman yeterlilik yönetimi ve randevu takibi.
          </p>
        </div>
        <button onClick={verileriGetir} className="btn btn-secondary">
          Verileri Yenile
        </button>
      </div>

      {hata && <div className="alert-error">{hata}</div>}

      {/* İstatistik Kartları */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Kayıtlı Danışan</div>
          <div className="stat-value">{danisanlar.length}</div>
          <div className="stat-sub">Toplam kullanıcı: {kullanicilar.length}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Aktif Uzman</div>
          <div className="stat-value">
            {aktifUzmanSayisi} <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-muted)" }}>/ {uzmanlar.length}</span>
          </div>
          <div className="stat-sub">85+ barajı geçen onaylı uzmanlar</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Toplam Randevu</div>
          <div className="stat-value">{randevular.length}</div>
          <div className="stat-sub">
            {onayliRandevuSayisi} onaylı • {bekleyenRandevuSayisi} bekleyen • {iptalRandevuSayisi} iptal
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Platform Memnuniyeti</div>
          <div className="stat-value">{genelOrtalama !== "-" ? `${genelOrtalama} ★` : "-"}</div>
          <div className="stat-sub">{puanliRandevular.length} tamamlanmış değerlendirme</div>
        </div>
      </div>

      {/* Sekme ve Arama Barı */}
      <div
        className="card-soft"
        style={{
          marginBottom: "16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setAktifSekme("uzmanlar")}
            className={aktifSekme === "uzmanlar" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
          >
            Uzman Başvuruları ({uzmanlar.length})
          </button>
          <button
            type="button"
            onClick={() => setAktifSekme("randevular")}
            className={aktifSekme === "randevular" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
          >
            Tüm Randevular ({randevular.length})
          </button>
        </div>

        <input
          type="text"
          className="input-field"
          placeholder={aktifSekme === "uzmanlar" ? "Uzman veya e-posta ara..." : "Danışan, uzman veya tarih ara..."}
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          style={{ maxWidth: "300px" }}
        />
      </div>

      {yukleniyor ? (
        <div className="card">Yükleniyor...</div>
      ) : aktifSekme === "uzmanlar" ? (
        filtrelenmisUzmanlar.length === 0 ? (
          <div className="card" style={{ color: "var(--text-muted)" }}>Kayıtlı uzman başvurusu bulunamadı.</div>
        ) : (
          <div className="table-wrap">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Ad Soyad</th>
                  <th>Uzmanlık</th>
                  <th>E-posta</th>
                  <th>Sınav / Puan</th>
                  <th>Durum</th>
                  <th>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {filtrelenmisUzmanlar.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 700 }}>{u.adSoyad}</td>
                    <td>{u.uzmanlik || "-"}</td>
                    <td>{u.email}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {u.sinavPuani !== null && u.sinavPuani !== undefined ? `${u.sinavPuani} / 100` : "Girmedi"}
                      </div>
                      {u.degerlendirmeSayisi > 0 && (
                        <div style={{ fontSize: "12px", color: "#9a5b00" }}>
                          ★ {u.ortalamaPuan} / 5 ({u.degerlendirmeSayisi})
                        </div>
                      )}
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
        )
      ) : filtrelenmisRandevular.length === 0 ? (
        <div className="card" style={{ color: "var(--text-muted)" }}>Randevu kaydı bulunamadı.</div>
      ) : (
        <div className="table-wrap">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Danışan</th>
                <th>Uzman</th>
                <th>Tarih / Saat</th>
                <th>Değerlendirme</th>
                <th>Durum</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filtrelenmisRandevular.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 700 }}>{r.danisanAdi}</td>
                  <td>{r.uzmanAdi}</td>
                  <td>{r.tarih} — {r.saat}</td>
                  <td>
                    {r.danisanPuani ? (
                      <span style={{ fontWeight: 700, color: "#9a5b00" }}>{r.danisanPuani} / 5 ★</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    <span className={`status-pill status-${r.status}`}>
                      {randevuDurumEtiketi[r.status] || r.status}
                    </span>
                  </td>
                  <td>
                    {r.status !== "iptal" ? (
                      <button onClick={() => randevuIptalEt(r.id)} className="btn btn-danger btn-sm">
                        İptal Et
                      </button>
                    ) : (
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>-</span>
                    )}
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
