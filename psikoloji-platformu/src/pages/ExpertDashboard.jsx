import { useEffect, useRef, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import MediaPermissionCheck from "../components/MediaPermissionCheck";
import SessionRoom from "./SessionRoom";

const VARSAYILAN_SAATLER = [
  "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00",
  "17:00", "18:00", "19:00", "20:00",
];

export default function ExpertDashboard() {
  const { user, userData, refreshUserData } = useAuth();
  const { bildirimGoster } = useToast();
  const [randevular, setRandevular] = useState([]);
  const [aktifSeans, setAktifSeans] = useState(null);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const bilinenRandevularRef = useRef(new Set());
  const ilkRandevuYuklemesiRef = useRef(true);

  // Müsaitlik Saatleri (Slot Yönetimi)
  const [musaitSaatler, setMusaitSaatler] = useState(
    Array.isArray(userData?.musaitSaatler) && userData.musaitSaatler.length > 0
      ? userData.musaitSaatler
      : ["10:00", "11:00", "14:00", "15:00", "16:00"]
  );
  const [ozelSaat, setOzelSaat] = useState("");
  const [slotKaydediliyor, setSlotKaydediliyor] = useState(false);

  // Danışan Kartı ve Not Arşivi Modalı
  const [seciliDanisan, setSeciliDanisan] = useState(null);
  const [danisanNotu, setDanisanNotu] = useState("");
  const [danisanMoodlari, setDanisanMoodlari] = useState([]);
  const [notYukleniyor, setNotYukleniyor] = useState(false);
  const [notKaydediliyor, setNotKaydediliyor] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "appointments"), where("uzmanId", "==", user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        liste.sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));

        if (ilkRandevuYuklemesiRef.current) {
          liste.forEach((r) => bilinenRandevularRef.current.add(r.id));
          ilkRandevuYuklemesiRef.current = false;
        } else {
          liste.forEach((r) => {
            if (!bilinenRandevularRef.current.has(r.id)) {
              bilinenRandevularRef.current.add(r.id);
              bildirimGoster(
                `Yeni randevu talebi: ${r.danisanAdi} (${r.tarih} — ${r.saat})`,
                { tip: "info" }
              );
            }
          });
        }

        setRandevular(liste);
      },
      (err) => {
        setHata("Randevular yüklenemedi: " + err.message);
      }
    );
    return () => unsub();
  }, [user.uid, bildirimGoster]);

  function saatToggle(saat) {
    setMusaitSaatler((prev) => {
      if (prev.includes(saat)) {
        return prev.filter((s) => s !== saat);
      }
      return [...prev, saat].sort();
    });
  }

  function ozelSaatEkle(e) {
    e.preventDefault();
    if (!ozelSaat) return;
    if (!musaitSaatler.includes(ozelSaat)) {
      setMusaitSaatler((prev) => [...prev, ozelSaat].sort());
    }
    setOzelSaat("");
  }

  async function musaitlikKaydet() {
    setSlotKaydediliyor(true);
    setHata("");
    setMesaj("");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        musaitSaatler: [...musaitSaatler].sort(),
      });
      if (refreshUserData) {
        await refreshUserData(user.uid);
      }
      setMesaj("Müsaitlik saatleriniz güncellendi.");
    } catch (err) {
      setHata("Müsaitlik saatleri kaydedilemedi: " + err.message);
    } finally {
      setSlotKaydediliyor(false);
    }
  }

  async function randevuDurumGuncelle(id, yeniDurum) {
    setHata("");
    try {
      await updateDoc(doc(db, "appointments", id), { status: yeniDurum });
    } catch (err) {
      setHata("Randevu güncellenemedi: " + err.message);
    }
  }

  async function danisanKartiniAc(danisanId, danisanAdi) {
    setSeciliDanisan({ id: danisanId, adSoyad: danisanAdi });
    setDanisanNotu("");
    setDanisanMoodlari([]);
    setNotYukleniyor(true);
    setHata("");
    try {
      const noteRef = doc(db, "privateExpertNotes", `${user.uid}_${danisanId}`);
      const moodQ = query(collection(db, "moodLogs"), where("danisanId", "==", danisanId));
      const [snap, moodSnap] = await Promise.all([getDoc(noteRef), getDocs(moodQ)]);
      if (snap.exists() && typeof snap.data().notMetni === "string") {
        setDanisanNotu(snap.data().notMetni);
      }
      const paylasilanMoodlar = moodSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((m) => m.uzmanlaPaylas !== false)
        .sort((a, b) => (b.tarih || "").localeCompare(a.tarih || ""))
        .slice(0, 7);
      setDanisanMoodlari(paylasilanMoodlar);
    } catch (err) {
      setHata("Danışan bilgileri okunamadı: " + err.message);
    } finally {
      setNotYukleniyor(false);
    }
  }

  async function danisanNotunuKaydet(e) {
    e.preventDefault();
    if (!seciliDanisan) return;
    setNotKaydediliyor(true);
    setHata("");
    try {
      const noteRef = doc(db, "privateExpertNotes", `${user.uid}_${seciliDanisan.id}`);
      await setDoc(
        noteRef,
        {
          uzmanId: user.uid,
          danisanId: seciliDanisan.id,
          danisanAdi: seciliDanisan.adSoyad,
          notMetni: danisanNotu.trim(),
          guncellenmeTarihi: serverTimestamp(),
        },
        { merge: true }
      );
      setMesaj(`${seciliDanisan.adSoyad} için özel not defteri güncellendi.`);
      setSeciliDanisan(null);
    } catch (err) {
      setHata("Not kaydedilemedi: " + err.message);
    } finally {
      setNotKaydediliyor(false);
    }
  }

  if (aktifSeans) {
    return (
      <SessionRoom
        randevu={aktifSeans}
        kapat={() => setAktifSeans(null)}
        onSeansBitti={() => setMesaj("Görüntülü görüşme sonlandırıldı.")}
      />
    );
  }

  const durumEtiketi = {
    bekliyor: "Onay Bekliyor",
    onaylandi: "Onaylandı",
    iptal: "İptal Edildi",
  };

  // Özel eklenmiş saatleri de görünür kıl
  const tumGorunenSaatler = Array.from(new Set([...VARSAYILAN_SAATLER, ...musaitSaatler])).sort();

  // Seçili danışanın geçmiş randevuları
  const danisanGecmisi = seciliDanisan
    ? randevular.filter((r) => r.danisanId === seciliDanisan.id)
    : [];

  return (
    <div>
      {/* Danışan Kartı ve Özel Not Arşivi Modalı */}
      {seciliDanisan && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1100,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "620px", width: "100%", maxHeight: "86vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
                  Danışan Kartı — {seciliDanisan.adSoyad}
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  Toplam {danisanGecmisi.length} randevu kaydı • Özel notlar danışana yansımaz.
                </p>
              </div>
              <button onClick={() => setSeciliDanisan(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>

            <div className="card-soft" style={{ marginBottom: "16px" }}>
              <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>
                Özel Klinik Not Defteri (Kalıcı)
              </div>
              {notYukleniyor ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>Yükleniyor...</p>
              ) : (
                <form onSubmit={danisanNotunuKaydet} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <textarea
                    rows={4}
                    className="textarea-field"
                    placeholder={`${seciliDanisan.adSoyad} için özel notlarınız...`}
                    value={danisanNotu}
                    onChange={(e) => setDanisanNotu(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                    <button type="button" onClick={() => setSeciliDanisan(null)} className="btn btn-secondary btn-sm">
                      İptal
                    </button>
                    <button type="submit" disabled={notKaydediliyor} className="btn btn-primary btn-sm">
                      {notKaydediliyor ? "Kaydediliyor..." : "Notu Kaydet"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="card-soft" style={{ marginBottom: "16px" }}>
              <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>
                Paylaşılan Duygu Durumu Özeti (Son 7 Kayıt)
              </div>
              {notYukleniyor ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>Yükleniyor...</p>
              ) : danisanMoodlari.length === 0 ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                  Danışanın paylaştığı duygu durumu kaydı bulunmuyor.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {danisanMoodlari.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        background: "#fff",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        padding: "8px 10px",
                        fontSize: "12.5px",
                      }}
                    >
                      <strong>{m.tarih}</strong> — {m.emoji} {m.etiket} ({m.puan}/5)
                      {m.not && <div style={{ color: "var(--text-muted)", marginTop: "2px" }}>“{m.not}”</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>
                Randevu Geçmişi
              </div>
              {danisanGecmisi.length === 0 ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Randevu geçmişi bulunamadı.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {danisanGecmisi.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        padding: "10px 12px",
                        background: "#fff",
                        fontSize: "13px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <strong>{g.tarih} — {g.saat}</strong>
                        <span className={`status-pill status-${g.status}`}>
                          {durumEtiketi[g.status] || g.status}
                        </span>
                      </div>
                      {g.not && (
                        <div style={{ marginTop: "5px", color: "var(--text-muted)" }}>
                          Danışan Notu: {g.not}
                        </div>
                      )}
                      {g.danisanPuani && (
                        <div style={{ marginTop: "4px", color: "#9a5b00", fontWeight: 700 }}>
                          Puan: {g.danisanPuani} / 5 ★ {g.danisanYorumu ? `— "${g.danisanYorumu}"` : ""}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>Uzman Paneli</h3>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Yeterlilik Sınavı Puanı: <strong style={{ color: "var(--success-text)" }}>{userData.sinavPuani ?? "-"} / 100</strong>
            {userData.degerlendirmeSayisi > 0 && (
              <> • Danışan Puanı: <strong style={{ color: "#9a5b00" }}>★ {userData.ortalamaPuan} / 5 ({userData.degerlendirmeSayisi})</strong></>
            )}
          </p>
        </div>
      </div>

      {mesaj && <div className="alert-success">{mesaj}</div>}
      {hata && <div className="alert-error">{hata}</div>}

      {/* Müsaitlik Saatleri (Slot Sistemi) */}
      <section className="card" style={{ marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "10px" }}>
          <div>
            <h4 className="section-title" style={{ fontSize: "16px", marginBottom: "3px" }}>
              Müsaitlik Saatleri (Randevu Slotları)
            </h4>
            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
              Danışanların seçebileceği günlük randevu saatlerini açıp kapatabilirsiniz.
            </p>
          </div>
          <button onClick={musaitlikKaydet} disabled={slotKaydediliyor} className="btn btn-primary btn-sm">
            {slotKaydediliyor ? "Kaydediliyor..." : "Saatleri Kaydet"}
          </button>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
          {tumGorunenSaatler.map((saat) => {
            const aktif = musaitSaatler.includes(saat);
            return (
              <button
                key={saat}
                type="button"
                onClick={() => saatToggle(saat)}
                className={aktif ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                style={{ minWidth: "74px" }}
              >
                {saat}
              </button>
            );
          })}
        </div>

        <form onSubmit={ozelSaatEkle} style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <input
            type="time"
            className="input-field"
            value={ozelSaat}
            onChange={(e) => setOzelSaat(e.target.value)}
            style={{ width: "140px", padding: "7px 10px" }}
          />
          <button type="submit" className="btn btn-secondary btn-sm">
            Özel Saat Ekle
          </button>
        </form>
      </section>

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
                  <th>Puan</th>
                  <th>Durum</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {randevular.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => danisanKartiniAc(r.danisanId, r.danisanAdi)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          color: "var(--primary)",
                          fontWeight: 700,
                          cursor: "pointer",
                          textDecoration: "underline",
                          textAlign: "left",
                        }}
                      >
                        {r.danisanAdi}
                      </button>
                    </td>
                    <td>{r.tarih} — {r.saat}</td>
                    <td>{r.not || "-"}</td>
                    <td>
                      {r.danisanPuani ? (
                        <span style={{ fontWeight: 700, color: "#9a5b00" }}>
                          {r.danisanPuani} / 5 ★
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <span className={`status-pill status-${r.status}`}>
                        {durumEtiketi[r.status] || r.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          onClick={() => danisanKartiniAc(r.danisanId, r.danisanAdi)}
                          className="btn btn-secondary btn-sm"
                        >
                          Danışan Kartı
                        </button>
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
