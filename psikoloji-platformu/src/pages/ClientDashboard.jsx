import { useEffect, useState } from "react";
import { collection, query, where, getDocs, addDoc, onSnapshot } from "firebase/firestore";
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

  async function uzmanlariYukle() {
    try {
      const uzmanQ = query(
        collection(db, "users"),
        where("role", "==", "uzman"),
        where("status", "==", "aktif")
      );
      const uzmanSnap = await getDocs(uzmanQ);
      setUzmanlar(uzmanSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      setHata("Uzmanlar yüklenemedi: " + err.message);
    }
  }

  useEffect(() => {
    uzmanlariYukle();

    const randevuQ = query(
      collection(db, "appointments"),
      where("danisanId", "==", user.uid)
    );
    const unsub = onSnapshot(
      randevuQ,
      (randevuSnap) => {
        const liste = randevuSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        liste.sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));
        setRandevular(liste);
      },
      (err) => {
        setHata("Randevular yüklenemedi: " + err.message);
      }
    );

    return () => unsub();
  }, [user.uid]);

  if (aktifSeans) {
    const guncelSeans = randevular.find((item) => item.id === aktifSeans.id) || aktifSeans;
    return <SessionRoom randevu={guncelSeans} kapat={() => setAktifSeans(null)} />;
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
        uzmanNotu: "",
        danisanNotu: "",
        status: "bekliyor",
        olusturulmaTarihi: new Date().toISOString(),
      });

      setMesaj(`${seciliUzman.adSoyad} için randevu talebiniz oluşturuldu.`);
      setSeciliUzman(null);
      setTarih("");
      setSaat("");
      setNotMetni("");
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
      <div className="ai-banner">
        <div>
          <h4>Bir insanla konuşmaya henüz hazır değil misin?</h4>
          <p>
            7/24 aktif Yapay Zeka Destek Asistanı ile yargılanmadan sohbet edebilir, içini dökebilirsin.
          </p>
        </div>
        <button onClick={() => setAiAcik(true)} className="btn btn-light">
          Yapay Zeka ile Konuş
        </button>
      </div>

      {mesaj && <div className="alert-success">{mesaj}</div>}
      {hata && <div className="alert-error">{hata}</div>}

      <div className="section-header" style={{ marginTop: 0 }}>
        <h3 className="section-title">Onaylı Psikologlar ve Uzmanlar</h3>
      </div>

      {uzmanlar.length === 0 ? (
        <div className="card" style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Şu an aktif/onaylı uzman bulunmuyor.
        </div>
      ) : (
        <div className="expert-grid">
          {uzmanlar.map((u) => (
            <div key={u.id} className="expert-card">
              <div>
                <h4 className="expert-name">{u.adSoyad}</h4>
                <p className="expert-spec">{u.uzmanlik || "Uzman"}</p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <span className="score-tag">Yeterlilik: {u.sinavPuani ?? "-"} / 100</span>
                <button
                  onClick={() => {
                    setSeciliUzman(u);
                    setMesaj("");
                    setHata("");
                  }}
                  className="btn btn-primary"
                >
                  Randevu Al
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {seciliUzman && (
        <section className="card" style={{ maxWidth: "480px", marginTop: "24px", borderColor: "var(--primary)" }}>
          <h4 style={{ margin: "0 0 14px", fontSize: "16px", fontWeight: 700, color: "var(--primary)" }}>
            {seciliUzman.adSoyad} — Randevu Talebi
          </h4>
          <form onSubmit={randevuOlustur} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <label style={{ fontSize: "13px", fontWeight: 600 }}>
              Tarih
              <input
                type="date"
                className="input-field"
                value={tarih}
                onChange={(e) => setTarih(e.target.value)}
                required
                style={{ marginTop: "5px" }}
              />
            </label>
            <label style={{ fontSize: "13px", fontWeight: 600 }}>
              Saat
              <input
                type="time"
                className="input-field"
                value={saat}
                onChange={(e) => setSaat(e.target.value)}
                required
                style={{ marginTop: "5px" }}
              />
            </label>
            <label style={{ fontSize: "13px", fontWeight: 600 }}>
              Kısa Not (İsteğe bağlı)
              <textarea
                rows={3}
                className="textarea-field"
                placeholder="Görüşmek istediğiniz konu hakkında kısa bilgi..."
                value={notMetni}
                onChange={(e) => setNotMetni(e.target.value)}
                style={{ marginTop: "5px" }}
              />
            </label>
            <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
              <button type="submit" className="btn btn-primary">
                Randevuyu Gönder
              </button>
              <button type="button" onClick={() => setSeciliUzman(null)} className="btn btn-secondary">
                Vazgeç
              </button>
            </div>
          </form>
        </section>
      )}

      <section style={{ marginTop: "28px" }}>
        <div className="section-header">
          <h4 className="section-title">Randevularım</h4>
          <button onClick={uzmanlariYukle} className="btn btn-secondary btn-sm">
            Yenile
          </button>
        </div>
        {randevular.length === 0 ? (
          <div className="card" style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            Henüz bir randevunuz yok.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Uzman</th>
                  <th>Tarih / Saat</th>
                  <th>Not</th>
                  <th>Uzman Notu</th>
                  <th>Kişisel Notum</th>
                  <th>Durum</th>
                  <th>Seans</th>
                </tr>
              </thead>
              <tbody>
                {randevular.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 700 }}>{r.uzmanAdi}</td>
                    <td>{r.tarih} — {r.saat}</td>
                    <td>{r.not || "-"}</td>
                    <td style={{ maxWidth: "240px", fontSize: "13px" }}>{r.uzmanNotu || "-"}</td>
                    <td style={{ maxWidth: "240px", fontSize: "13px" }}>{r.danisanNotu || "-"}</td>
                    <td>
                      <span className={`status-pill status-${r.status}`}>
                        {durumEtiketi[r.status] || r.status}
                      </span>
                    </td>
                    <td>
                      {r.status === "onaylandi" ? (
                        <button onClick={() => setAktifSeans(r)} className="btn btn-primary btn-sm">
                          Seans Odasına Gir
                        </button>
                      ) : (
                        <span style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>-</span>
                      )}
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