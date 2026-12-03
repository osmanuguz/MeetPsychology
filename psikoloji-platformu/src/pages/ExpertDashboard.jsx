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
import AppointmentQuickChat from "../components/AppointmentQuickChat";
import UpcomingSessionBanner from "../components/UpcomingSessionBanner";
import SessionRoom from "./SessionRoom";
import {
  googleTakvimLinkiOlustur,
  HAFTA_GUNLERI,
  VARSAYILAN_CALISMA_GUNLERI,
} from "../utils/calendar";
import { epostaBildirimiGonder } from "../utils/emailNotify";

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

  const oncekiRandevularRef = useRef(new Map());
  const ilkRandevuYuklemesiRef = useRef(true);

  // Müsaitlik Saatleri & Haftalık Çalışma Günleri
  const [musaitSaatler, setMusaitSaatler] = useState(
    Array.isArray(userData?.musaitSaatler) && userData.musaitSaatler.length > 0
      ? userData.musaitSaatler
      : ["10:00", "11:00", "14:00", "15:00", "16:00"]
  );
  const [calismaGunleri, setCalismaGunleri] = useState(
    Array.isArray(userData?.calismaGunleri) && userData.calismaGunleri.length > 0
      ? userData.calismaGunleri
      : VARSAYILAN_CALISMA_GUNLERI
  );
  const [ozelSaat, setOzelSaat] = useState("");
  const [slotKaydediliyor, setSlotKaydediliyor] = useState(false);

  // Danışan Kartı ve Not Arşivi Modalı
  const [seciliDanisan, setSeciliDanisan] = useState(null);
  const [danisanNotu, setDanisanNotu] = useState("");
  const [danisanMoodlari, setDanisanMoodlari] = useState([]);
  const [notYukleniyor, setNotYukleniyor] = useState(false);
  const [notKaydediliyor, setNotKaydediliyor] = useState(false);

  // Danışana Görünür Seans Özeti / Öneri Modalı
  const [ozetRandevusu, setOzetRandevusu] = useState(null);
  const [ozetMetni, setOzetMetni] = useState("");
  const [ozetKaydediliyor, setOzetKaydediliyor] = useState(false);

  // Hızlı randevu mesajlaşma modalı
  const [mesajRandevusu, setMesajRandevusu] = useState(null);

  // Uzman Psikoeğitim Rehber Yazısı Yayınlama
  const [yaziPaneliAcik, setYaziPaneliAcik] = useState(false);
  const [yaziBaslik, setYaziBaslik] = useState("");
  const [yaziKategori, setYaziKategori] = useState("Kaygı Yönetimi");
  const [yaziIcerik, setYaziIcerik] = useState("");
  const [yaziKaydediliyor, setYaziKaydediliyor] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "appointments"), where("uzmanId", "==", user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        liste.sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));

        if (ilkRandevuYuklemesiRef.current) {
          liste.forEach((r) =>
            oncekiRandevularRef.current.set(r.id, {
              status: r.status,
              tarih: r.tarih,
              saat: r.saat,
              hazirlikTarihi: r.hazirlikFormu?.guncellenmeTarihi || "",
            })
          );
          ilkRandevuYuklemesiRef.current = false;
        } else {
          liste.forEach((r) => {
            const onceki = oncekiRandevularRef.current.get(r.id);
            const yeniHazirlik = r.hazirlikFormu?.guncellenmeTarihi || "";
            if (!onceki) {
              bildirimGoster(
                `Yeni randevu talebi: ${r.danisanAdi} (${r.tarih} — ${r.saat})`,
                { tip: "info" }
              );
            } else {
              if (onceki.status !== "iptal" && r.status === "iptal" && r.iptalEden === "danisan") {
                bildirimGoster(
                  `${r.danisanAdi} randevusunu iptal etti (${r.tarih} — ${r.saat}).`,
                  { tip: "danger" }
                );
              } else if (onceki.tarih !== r.tarih || onceki.saat !== r.saat) {
                bildirimGoster(
                  `${r.danisanAdi} randevu saatini değiştirdi: ${r.tarih} — ${r.saat}`,
                  { tip: "info" }
                );
              } else if (yeniHazirlik && onceki.hazirlikTarihi !== yeniHazirlik) {
                bildirimGoster(
                  `${r.danisanAdi} seans öncesi hazırlık formunu doldurdu.`,
                  { tip: "info" }
                );
              }
            }
            oncekiRandevularRef.current.set(r.id, {
              status: r.status,
              tarih: r.tarih,
              saat: r.saat,
              hazirlikTarihi: yeniHazirlik,
            });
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

  function gunToggle(gunKodu) {
    setCalismaGunleri((prev) => {
      if (prev.includes(gunKodu)) {
        return prev.filter((g) => g !== gunKodu);
      }
      return [...prev, gunKodu];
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
    if (calismaGunleri.length === 0) {
      setHata("En az bir çalışma günü seçmelisiniz.");
      return;
    }
    if (musaitSaatler.length === 0) {
      setHata("En az bir müsait saat dilimi seçmelisiniz.");
      return;
    }
    setSlotKaydediliyor(true);
    setHata("");
    setMesaj("");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        musaitSaatler: [...musaitSaatler].sort(),
        calismaGunleri,
      });
      if (refreshUserData) {
        await refreshUserData(user.uid);
      }
      setMesaj("Çalışma günleriniz ve müsaitlik saatleriniz güncellendi.");
    } catch (err) {
      setHata("Takvim ayarları kaydedilemedi: " + err.message);
    } finally {
      setSlotKaydediliyor(false);
    }
  }

  async function randevuDurumGuncelle(id, yeniDurum) {
    setHata("");
    try {
      await updateDoc(doc(db, "appointments", id), {
        status: yeniDurum,
        iptalEden: yeniDurum === "iptal" ? "uzman" : "",
      });

      const hedef = randevular.find((r) => r.id === id);
      if (hedef?.danisanEmail) {
        if (yeniDurum === "onaylandi") {
          epostaBildirimiGonder({
            to: hedef.danisanEmail,
            subject: `Randevunuz Onaylandı — ${userData.adSoyad}`,
            baslik: "Randevunuz Onaylandı",
            mesaj: `${userData.adSoyad}, talep ettiğiniz seans randevusunu onayladı. Seans saatinde panelinizden canlı odaya katılabilirsiniz.`,
            detaylar: [`Uzman: ${userData.adSoyad}`, `Tarih: ${hedef.tarih}`, `Saat: ${hedef.saat}`],
          });
        } else if (yeniDurum === "iptal") {
          epostaBildirimiGonder({
            to: hedef.danisanEmail,
            subject: `Randevu Güncellemesi — ${userData.adSoyad}`,
            baslik: "Randevunuz İptal Edildi",
            mesaj: `${userData.adSoyad} ile planlanan randevunuz iptal edildi. Panelinizden yeni bir müsait saat seçebilirsiniz.`,
            detaylar: [`Tarih: ${hedef.tarih}`, `Saat: ${hedef.saat}`],
          });
        }
      }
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

  async function seansOzetiniKaydet(e) {
    e.preventDefault();
    if (!ozetRandevusu) return;
    setOzetKaydediliyor(true);
    setHata("");
    try {
      await updateDoc(doc(db, "appointments", ozetRandevusu.id), {
        uzmanOzeti: ozetMetni.trim(),
        uzmanOzetiTarihi: serverTimestamp(),
      });
      setMesaj(`${ozetRandevusu.danisanAdi} için seans özeti ve öneriler kaydedildi.`);
      setOzetRandevusu(null);
    } catch (err) {
      setHata("Seans özeti kaydedilemedi: " + err.message);
    } finally {
      setOzetKaydediliyor(false);
    }
  }

  async function rehberYaziYayinla(e) {
    e.preventDefault();
    if (!yaziBaslik.trim() || !yaziIcerik.trim()) {
      setHata("Rehber yazısı için başlık ve içerik girmelisiniz.");
      return;
    }
    setYaziKaydediliyor(true);
    setHata("");
    setMesaj("");
    try {
      const mevcut = Array.isArray(userData?.rehberYazilar) ? userData.rehberYazilar : [];
      const yeniYazi = {
        id: Date.now().toString(),
        baslik: yaziBaslik.trim(),
        kategori: yaziKategori.trim() || "Uzman Yazısı",
        icerik: yaziIcerik.trim(),
        tarih: new Date().toLocaleDateString("sv-SE"),
      };
      await updateDoc(doc(db, "users", user.uid), {
        rehberYazilar: [yeniYazi, ...mevcut],
      });
      if (refreshUserData) await refreshUserData(user.uid);
      setYaziBaslik("");
      setYaziIcerik("");
      setMesaj("Rehber yazınız yayınlandı; danışanlar Rehber Yazılar bölümünden okuyabilir.");
    } catch (err) {
      setHata("Rehber yazısı yayınlanamadı: " + err.message);
    } finally {
      setYaziKaydediliyor(false);
    }
  }

  async function rehberYaziSil(id) {
    try {
      const mevcut = Array.isArray(userData?.rehberYazilar) ? userData.rehberYazilar : [];
      await updateDoc(doc(db, "users", user.uid), {
        rehberYazilar: mevcut.filter((y) => y.id !== id),
      });
      if (refreshUserData) await refreshUserData(user.uid);
    } catch (err) {
      setHata("Yazı silinemedi: " + err.message);
    }
  }

  if (aktifSeans) {
    const guncelSeans = randevular.find((item) => item.id === aktifSeans.id) || aktifSeans;
    return (
      <SessionRoom
        randevu={guncelSeans}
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

  const tumGorunenSaatler = Array.from(new Set([...VARSAYILAN_SAATLER, ...musaitSaatler])).sort();

  const danisanGecmisi = seciliDanisan
    ? randevular.filter((r) => r.danisanId === seciliDanisan.id)
    : [];

  const benimYazilarim = Array.isArray(userData?.rehberYazilar) ? userData.rehberYazilar : [];
  const bekleyenSayisi = randevular.filter((r) => r.status === "bekliyor").length;
  const onayliSayisi = randevular.filter((r) => r.status === "onaylandi").length;
  const benzersizDanisanSayisi = new Set(randevular.map((r) => r.danisanId).filter(Boolean)).size;

  return (
    <div>
      {/* Randevu Hızlı Mesajlaşma Modalı */}
      {mesajRandevusu && (
        <AppointmentQuickChat
          randevu={mesajRandevusu}
          kapat={() => setMesajRandevusu(null)}
        />
      )}

      {/* Danışana Görünür Seans Özeti & Ev Ödevi Modalı */}
      {ozetRandevusu && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1150,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "540px", width: "100%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
                  Seans Özeti & Öneriler — {ozetRandevusu.danisanAdi}
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {ozetRandevusu.tarih} — {ozetRandevusu.saat} • Bu metin danışanın kendi panelinde görüntülenir.
                </p>
              </div>
              <button type="button" onClick={() => setOzetRandevusu(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>

            <form onSubmit={seansOzetiniKaydet} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <textarea
                rows={5}
                className="textarea-field"
                placeholder="Danışana bırakmak istediğiniz seans özeti, farkındalık notları veya haftalık nefes/günlük egzersiz önerileri..."
                value={ozetMetni}
                onChange={(e) => setOzetMetni(e.target.value)}
              />
              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setOzetRandevusu(null)} className="btn btn-secondary">
                  Vazgeç
                </button>
                <button type="submit" disabled={ozetKaydediliyor} className="btn btn-primary">
                  {ozetKaydediliyor ? "Kaydediliyor..." : "Özeti Kaydet ve Paylaş"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                Özel Klinik Not Defteri (Kalıcı & Gizli)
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
                        background: "var(--bg-surface)",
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
                        background: "var(--bg-surface)",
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
                      {g.hazirlikFormu && (
                        <div
                          style={{
                            marginTop: "6px",
                            padding: "8px 10px",
                            borderRadius: "8px",
                            background: "var(--bg-soft)",
                            border: "1px solid var(--border)",
                            fontSize: "12.5px",
                          }}
                        >
                          <div style={{ fontWeight: 700, color: "var(--primary)", marginBottom: "3px" }}>
                            📋 Seans Öncesi Hazırlık Formu
                          </div>
                          <div><strong>Önceki Destek:</strong> {g.hazirlikFormu.oncekiDestek}</div>
                          <div><strong>Öncelikli Konu:</strong> {g.hazirlikFormu.oncelikliKonu || "-"}</div>
                          {g.hazirlikFormu.beklenti && (
                            <div><strong>Beklenti:</strong> {g.hazirlikFormu.beklenti}</div>
                          )}
                        </div>
                      )}
                      {g.uzmanOzeti && (
                        <div style={{ marginTop: "5px", color: "var(--success-text)" }}>
                          Paylaşılan Özet: {g.uzmanOzeti}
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

      <UpcomingSessionBanner
        randevular={randevular}
        isUzman={true}
        onSeansaGir={(r) => setAktifSeans(r)}
      />

      {/* Uzman Paneli Özet İstatistik Kartları */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Onay Bekleyen</div>
          <div className="stat-value">{bekleyenSayisi}</div>
          <div className="stat-sub">Yanıt bekleyen randevu talebi</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Onaylı Seanslar</div>
          <div className="stat-value">{onayliSayisi}</div>
          <div className="stat-sub">Toplam {randevular.length} randevu kaydı</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Danışan Sayısı</div>
          <div className="stat-value">{benzersizDanisanSayisi}</div>
          <div className="stat-sub">Size başvuran tekil danışanlar</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Memnuniyet Puanı</div>
          <div className="stat-value">
            {userData.degerlendirmeSayisi > 0 ? `${userData.ortalamaPuan} ★` : "-"}
          </div>
          <div className="stat-sub">{userData.degerlendirmeSayisi || 0} değerlendirme</div>
        </div>
      </div>

      {/* Çalışma Günleri ve Müsaitlik Saatleri */}
      <section className="card" style={{ marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
          <div>
            <h4 className="section-title" style={{ fontSize: "16px", marginBottom: "3px" }}>
              Çalışma Günleri & Müsaitlik Saatleri
            </h4>
            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
              Danışanların randevu alabileceği haftanın günlerini ve saat dilimlerini belirleyin.
            </p>
          </div>
          <button onClick={musaitlikKaydet} disabled={slotKaydediliyor} className="btn btn-primary btn-sm">
            {slotKaydediliyor ? "Kaydediliyor..." : "Takvimi Kaydet"}
          </button>
        </div>

        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "6px" }}>
            Çalışma Günleri
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {HAFTA_GUNLERI.map((gun) => {
              const acik = calismaGunleri.includes(gun.kod);
              return (
                <button
                  key={gun.kod}
                  type="button"
                  onClick={() => gunToggle(gun.kod)}
                  className={acik ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  style={{ minWidth: "66px" }}
                >
                  {gun.kisa}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "6px" }}>
          Randevu Saatleri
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

      {/* Uzman Psikoeğitim Rehber Yazısı Yayınlama */}
      <section className="card" style={{ marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <div>
            <h4 className="section-title" style={{ fontSize: "16px", marginBottom: "3px" }}>
              Psikoeğitim Rehber Yazılarım ({benimYazilarim.length})
            </h4>
            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
              Danışanların okuyabileceği kısa farkındalık ve bilgilendirme yazıları paylaşın.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setYaziPaneliAcik((prev) => !prev)}
            className="btn btn-secondary btn-sm"
          >
            {yaziPaneliAcik ? "Paneli Kapat" : "✍️ Yeni Rehber Yazısı"}
          </button>
        </div>

        {yaziPaneliAcik && (
          <div className="card-soft" style={{ marginTop: "14px" }}>
            <form onSubmit={rehberYaziYayinla} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Yazı Başlığı (Örn: Sınav Kaygısıyla Baş Etmenin 3 Adımı)"
                  value={yaziBaslik}
                  onChange={(e) => setYaziBaslik(e.target.value)}
                  required
                  style={{ flex: "2 1 240px" }}
                />
                <input
                  type="text"
                  className="input-field"
                  placeholder="Kategori (Örn: Kaygı Yönetimi)"
                  value={yaziKategori}
                  onChange={(e) => setYaziKategori(e.target.value)}
                  style={{ flex: "1 1 160px" }}
                />
              </div>
              <textarea
                rows={4}
                className="textarea-field"
                placeholder="Danışanlar için anlaşılır, bilgilendirici rehber içeriğinizi yazın..."
                value={yaziIcerik}
                onChange={(e) => setYaziIcerik(e.target.value)}
                required
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" disabled={yaziKaydediliyor} className="btn btn-primary btn-sm">
                  {yaziKaydediliyor ? "Yayınlanıyor..." : "Yazıyı Yayınla"}
                </button>
              </div>
            </form>

            {benimYazilarim.length > 0 && (
              <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
                {benimYazilarim.map((y) => (
                  <div
                    key={y.id}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      padding: "10px 12px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      fontSize: "13px",
                    }}
                  >
                    <div>
                      <strong>{y.baslik}</strong>{" "}
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        • {y.kategori} ({y.tarih})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => rehberYaziSil(y.id)}
                      className="btn btn-danger btn-sm"
                    >
                      Sil
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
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
                    <td>
                      {r.tarih} — {r.saat}
                      {r.ertelendi && (
                        <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>(Tarih güncellendi)</div>
                      )}
                    </td>
                    <td>
                      <div>{r.not || "-"}</div>
                      {r.hazirlikFormu && (
                        <span
                          className="score-tag"
                          style={{
                            marginTop: "5px",
                            background: "var(--bg-accent-soft)",
                            color: "var(--primary)",
                          }}
                        >
                          📋 Hazırlık Formu Dolu
                        </span>
                      )}
                    </td>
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
                        {r.status === "onaylandi" && (
                          <>
                            <button onClick={() => setAktifSeans(r)} className="btn btn-primary btn-sm">
                              Seans Odasına Gir
                            </button>
                            <button
                              type="button"
                              onClick={() => setMesajRandevusu(r)}
                              className="btn btn-secondary btn-sm"
                            >
                              💬 Mesaj
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOzetRandevusu(r);
                                setOzetMetni(r.uzmanOzeti || "");
                              }}
                              className="btn btn-secondary btn-sm"
                            >
                              {r.uzmanOzeti ? "Özeti Düzenle" : "Seans Özeti"}
                            </button>
                            <a
                              href={googleTakvimLinkiOlustur(r, true)}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-secondary btn-sm"
                              style={{ textDecoration: "none" }}
                            >
                              Takvime Ekle
                            </a>
                          </>
                        )}
                        {r.status !== "onaylandi" && (
                          <button onClick={() => randevuDurumGuncelle(r.id, "onaylandi")} className="btn btn-success btn-sm">
                            Onayla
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
