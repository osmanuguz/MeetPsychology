import { useEffect, useRef, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import MediaPermissionCheck from "../components/MediaPermissionCheck";
import MoodTracker from "../components/MoodTracker";
import WellnessTools from "../components/WellnessTools";
import WellnessExtraTools from "../components/WellnessExtraTools";
import JournalAndGuides from "../components/JournalAndGuides";
import AppointmentQuickChat from "../components/AppointmentQuickChat";
import ExpertMatcherModal from "../components/ExpertMatcherModal";
import UpcomingSessionBanner from "../components/UpcomingSessionBanner";
import SessionRoom from "./SessionRoom";
import AiSupportChat from "./AiSupportChat";
import {
  googleTakvimLinkiOlustur,
  HAFTA_GUNLERI,
  VARSAYILAN_CALISMA_GUNLERI,
} from "../utils/calendar";
import { epostaBildirimiGonder } from "../utils/emailNotify";

const VARSAYILAN_UZMAN_SAATLERI = ["10:00", "11:00", "14:00", "15:00", "16:00"];

function tarihHaftaGunuBul(tarihStr) {
  if (!tarihStr) return null;
  const d = new Date(`${tarihStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.getDay();
}

function uzmanGunleriEtiketi(uzman) {
  const gunKodlari =
    Array.isArray(uzman?.calismaGunleri) && uzman.calismaGunleri.length > 0
      ? uzman.calismaGunleri
      : VARSAYILAN_CALISMA_GUNLERI;
  return HAFTA_GUNLERI.filter((g) => gunKodlari.includes(g.kod))
    .map((g) => g.kisa)
    .join(", ");
}

export default function ClientDashboard() {
  const { user, userData, updateProfile } = useAuth();
  const { bildirimGoster } = useToast();
  const [uzmanlar, setUzmanlar] = useState([]);
  const [randevular, setRandevular] = useState([]);
  const [seciliUzman, setSeciliUzman] = useState(null);
  const [aktifSeans, setAktifSeans] = useState(null);
  const [aiAcik, setAiAcik] = useState(false);

  const randevuDurumlariRef = useRef(new Map());
  const ilkRandevuYuklemesiRef = useRef(true);

  const [tarih, setTarih] = useState("");
  const [saat, setSaat] = useState("");
  const [doluSaatler, setDoluSaatler] = useState([]);
  const [slotKontrolEdiliyor, setSlotKontrolEdiliyor] = useState(false);
  const [notMetni, setNotMetni] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");

  // Görüşme sonu puanlama modalı
  const [puanlanacakSeans, setPuanlanacakSeans] = useState(null);
  const [secilenPuan, setSecilenPuan] = useState(5);
  const [puanYorumu, setPuanYorumu] = useState("");
  const [puanGonderiliyor, setPuanGonderiliyor] = useState(false);

  // Uzman arama / filtreleme ve profil modalı
  const [aramaMetni, setAramaMetni] = useState("");
  const [seciliUzmanlikFiltresi, setSeciliUzmanlikFiltresi] = useState("Tümü");
  const [sadeceFavoriler, setSadeceFavoriler] = useState(false);
  const [sihirbazAcik, setSihirbazAcik] = useState(false);
  const [profilUzman, setProfilUzman] = useState(null);
  const [uzmanYorumlari, setUzmanYorumlari] = useState([]);
  const [yorumlarYukleniyor, setYorumlarYukleniyor] = useState(false);

  // Seans özeti, hızlı mesaj ve seans öncesi hazırlık formu modalları
  const [goruntulenenOzetRandevu, setGoruntulenenOzetRandevu] = useState(null);
  const [mesajRandevusu, setMesajRandevusu] = useState(null);
  const [hazirlikRandevusu, setHazirlikRandevusu] = useState(null);
  const [oncekiDestek, setOncekiDestek] = useState("Hayır");
  const [oncelikliKonu, setOncelikliKonu] = useState("");
  const [beklenti, setBeklenti] = useState("");
  const [hazirlikKaydediliyor, setHazirlikKaydediliyor] = useState(false);

  // Randevu tarih/saat değiştirme (erteleme) modalı
  const [ertelenenRandevu, setErtelenenRandevu] = useState(null);
  const [yeniTarih, setYeniTarih] = useState("");
  const [yeniSaat, setYeniSaat] = useState("");
  const [ertelemeDoluSaatler, setErtelemeDoluSaatler] = useState([]);
  const [ertelemeKontrolEdiliyor, setErtelemeKontrolEdiliyor] = useState(false);
  const [ertelemeKaydediliyor, setErtelemeKaydediliyor] = useState(false);

  const bugunStr = new Date().toLocaleDateString("sv-SE");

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

        if (ilkRandevuYuklemesiRef.current) {
          liste.forEach((r) =>
            randevuDurumlariRef.current.set(r.id, {
              status: r.status,
              uzmanOzeti: r.uzmanOzeti || "",
            })
          );
          ilkRandevuYuklemesiRef.current = false;
        } else {
          liste.forEach((r) => {
            const onceki = randevuDurumlariRef.current.get(r.id);
            if (onceki) {
              if (onceki.status !== r.status) {
                if (r.status === "onaylandi") {
                  bildirimGoster(
                    `${r.uzmanAdi} randevunuzu onayladı! (${r.tarih} — ${r.saat})`,
                    { tip: "success" }
                  );
                } else if (r.status === "iptal" && r.iptalEden !== "danisan") {
                  bildirimGoster(
                    `${r.uzmanAdi} ile olan randevunuz iptal edildi (${r.tarih} — ${r.saat}).`,
                    { tip: "danger" }
                  );
                }
              }
              if ((r.uzmanOzeti || "") && onceki.uzmanOzeti !== r.uzmanOzeti) {
                bildirimGoster(
                  `${r.uzmanAdi} seans özetinizi ve önerilerini paylaştı.`,
                  { tip: "info" }
                );
              }
            }
            randevuDurumlariRef.current.set(r.id, {
              status: r.status,
              uzmanOzeti: r.uzmanOzeti || "",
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

  // Yeni randevu formu için dolu saatleri kontrol et
  useEffect(() => {
    async function doluSaatleriGetir() {
      if (!seciliUzman || !tarih) {
        setDoluSaatler([]);
        return;
      }
      setSlotKontrolEdiliyor(true);
      try {
        const q = query(
          collection(db, "appointments"),
          where("uzmanId", "==", seciliUzman.id)
        );
        const snap = await getDocs(q);
        const dolu = snap.docs
          .map((d) => d.data())
          .filter((r) => r.tarih === tarih && r.status !== "iptal")
          .map((r) => r.saat);
        setDoluSaatler(dolu);
        setSaat((prev) => (dolu.includes(prev) ? "" : prev));
      } catch (err) {
        setHata("Müsaitlik kontrol edilemedi: " + err.message);
      } finally {
        setSlotKontrolEdiliyor(false);
      }
    }
    doluSaatleriGetir();
  }, [seciliUzman, tarih]);

  // Erteleme modalı için dolu saatleri kontrol et
  useEffect(() => {
    async function ertelemeDoluSaatleriGetir() {
      if (!ertelenenRandevu || !yeniTarih) {
        setErtelemeDoluSaatler([]);
        return;
      }
      setErtelemeKontrolEdiliyor(true);
      try {
        const q = query(
          collection(db, "appointments"),
          where("uzmanId", "==", ertelenenRandevu.uzmanId)
        );
        const snap = await getDocs(q);
        const dolu = snap.docs
          .filter((d) => d.id !== ertelenenRandevu.id)
          .map((d) => d.data())
          .filter((r) => r.tarih === yeniTarih && r.status !== "iptal")
          .map((r) => r.saat);
        setErtelemeDoluSaatler(dolu);
        setYeniSaat((prev) => (dolu.includes(prev) ? "" : prev));
      } catch (err) {
        setHata("Müsaitlik kontrol edilemedi: " + err.message);
      } finally {
        setErtelemeKontrolEdiliyor(false);
      }
    }
    ertelemeDoluSaatleriGetir();
  }, [ertelenenRandevu, yeniTarih]);

  function seansBitisiniYakala(bitenRandevu) {
    setMesaj("Görüşme sonlandırıldı.");
    if (!bitenRandevu?.danisanPuani) {
      setSecilenPuan(5);
      setPuanYorumu("");
      setPuanlanacakSeans(bitenRandevu);
    }
  }

  async function uzmanProfiliniAc(uzman) {
    setProfilUzman(uzman);
    setUzmanYorumlari([]);
    setYorumlarYukleniyor(true);
    try {
      const q = query(collection(db, "appointments"), where("uzmanId", "==", uzman.id));
      const snap = await getDocs(q);
      const yorumlar = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((r) => Number(r.danisanPuani) > 0)
        .sort((a, b) => (b.olusturulmaTarihi || "").localeCompare(a.olusturulmaTarihi || ""));
      setUzmanYorumlari(yorumlar);
    } catch (err) {
      setHata("Uzman yorumları yüklenemedi: " + err.message);
    } finally {
      setYorumlarYukleniyor(false);
    }
  }

  async function puanlamayiKaydet(e) {
    e.preventDefault();
    if (!puanlanacakSeans) return;
    setPuanGonderiliyor(true);
    setHata("");

    try {
      await updateDoc(doc(db, "appointments", puanlanacakSeans.id), {
        danisanPuani: secilenPuan,
        danisanYorumu: puanYorumu.trim(),
        puanlanmaTarihi: serverTimestamp(),
      });

      const uzmanRef = doc(db, "users", puanlanacakSeans.uzmanId);
      const uzmanSnap = await getDoc(uzmanRef);
      if (uzmanSnap.exists()) {
        const uData = uzmanSnap.data();
        const eskiSayi = Number(uData.degerlendirmeSayisi || 0);
        const eskiOrtalama = Number(uData.ortalamaPuan || 0);
        const yeniSayi = eskiSayi + 1;
        const yeniOrtalama = Number(
          (((eskiOrtalama * eskiSayi) + secilenPuan) / yeniSayi).toFixed(1)
        );

        await updateDoc(uzmanRef, {
          ortalamaPuan: yeniOrtalama,
          degerlendirmeSayisi: yeniSayi,
        });
      }

      setMesaj(`${puanlanacakSeans.uzmanAdi} için ${secilenPuan}/5 puanınız kaydedildi. Teşekkür ederiz!`);
      setPuanlanacakSeans(null);
      await uzmanlariYukle();
    } catch (err) {
      setHata("Puan kaydedilemedi: " + err.message);
    } finally {
      setPuanGonderiliyor(false);
    }
  }

  async function danisanRandevuIptalEt(randevu) {
    setHata("");
    setMesaj("");
    try {
      await updateDoc(doc(db, "appointments", randevu.id), {
        status: "iptal",
        iptalEden: "danisan",
      });
      setMesaj(`${randevu.uzmanAdi} ile olan randevunuz iptal edildi.`);
    } catch (err) {
      setHata("Randevu iptal edilemedi: " + err.message);
    }
  }

  async function favoriToggle(uzmanId) {
    const mevcut = Array.isArray(userData?.favoriUzmanlar) ? userData.favoriUzmanlar : [];
    const yeniListe = mevcut.includes(uzmanId)
      ? mevcut.filter((id) => id !== uzmanId)
      : [...mevcut, uzmanId];
    try {
      await updateProfile({ favoriUzmanlar: yeniListe });
    } catch (err) {
      setHata("Favori listesi güncellenemedi: " + err.message);
    }
  }

  function hazirlikModalAc(randevu) {
    setHazirlikRandevusu(randevu);
    setOncekiDestek(randevu.hazirlikFormu?.oncekiDestek || "Hayır");
    setOncelikliKonu(randevu.hazirlikFormu?.oncelikliKonu || "");
    setBeklenti(randevu.hazirlikFormu?.beklenti || "");
  }

  function seansOzetiPdfYazdir(randevu) {
    if (!randevu?.uzmanOzeti) return;
    const kacis = (s = "") =>
      String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const win = window.open("", "_blank", "width=760,height=680");
    if (!win) return;
    win.document.write(`<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>MeetPsychology — Seans Özeti (${kacis(randevu.tarih)})</title>
  <style>
    body { font-family: "Segoe UI", Arial, sans-serif; color: #1f171a; max-width: 680px; margin: 36px auto; padding: 0 20px; line-height: 1.65; }
    .header { border-bottom: 2px solid #5a1829; padding-bottom: 14px; margin-bottom: 22px; }
    .brand { color: #5a1829; font-size: 22px; font-weight: 800; }
    .meta { color: #665a5e; font-size: 13px; margin-top: 6px; }
    .box { background: #fbf9f6; border: 1px solid #e8e0d8; border-radius: 10px; padding: 18px; white-space: pre-wrap; font-size: 14.5px; }
    .footer { margin-top: 28px; font-size: 11.5px; color: #665a5e; border-top: 1px solid #e8e0d8; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">MeetPsychology — Seans Özeti & Öneriler</div>
    <div class="meta">
      <strong>Danışan:</strong> ${kacis(userData?.adSoyad || "-")} &nbsp;|&nbsp;
      <strong>Uzman:</strong> ${kacis(randevu.uzmanAdi || "-")} &nbsp;|&nbsp;
      <strong>Tarih:</strong> ${kacis(randevu.tarih)} ${kacis(randevu.saat)}
    </div>
  </div>
  <div class="box">${kacis(randevu.uzmanOzeti)}</div>
  <div class="footer">
    Bu belge MeetPsychology üzerinden oluşturulmuş kişisel seans özetidir; tıbbi tanı niteliği taşımaz.
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  async function hazirlikFormuKaydet(e) {
    e.preventDefault();
    if (!hazirlikRandevusu) return;
    setHazirlikKaydediliyor(true);
    setHata("");
    try {
      await updateDoc(doc(db, "appointments", hazirlikRandevusu.id), {
        hazirlikFormu: {
          oncekiDestek,
          oncelikliKonu: oncelikliKonu.trim(),
          beklenti: beklenti.trim(),
          guncellenmeTarihi: new Date().toISOString(),
        },
      });
      setMesaj("Seans öncesi hazırlık formunuz uzmana iletildi.");
      setHazirlikRandevusu(null);
    } catch (err) {
      setHata("Hazırlık formu kaydedilemedi: " + err.message);
    } finally {
      setHazirlikKaydediliyor(false);
    }
  }

  async function randevuErtelemeKaydet(e) {
    e.preventDefault();
    if (!ertelenenRandevu || !yeniTarih || !yeniSaat) return;
    setErtelemeKaydediliyor(true);
    setHata("");
    setMesaj("");

    try {
      const q = query(
        collection(db, "appointments"),
        where("uzmanId", "==", ertelenenRandevu.uzmanId)
      );
      const snap = await getDocs(q);
      const cakisma = snap.docs
        .filter((d) => d.id !== ertelenenRandevu.id)
        .map((d) => d.data())
        .some((r) => r.tarih === yeniTarih && r.saat === yeniSaat && r.status !== "iptal");

      if (cakisma) {
        setHata("Seçtiğiniz saat az önce doldu. Lütfen başka bir saat seçin.");
        setYeniSaat("");
        return;
      }

      await updateDoc(doc(db, "appointments", ertelenenRandevu.id), {
        tarih: yeniTarih,
        saat: yeniSaat,
        status: "bekliyor",
        ertelendi: true,
        iptalEden: "",
      });

      setMesaj(`Randevunuz ${yeniTarih} — ${yeniSaat} olarak güncellendi ve uzman onayına gönderildi.`);
      setErtelenenRandevu(null);
      setYeniTarih("");
      setYeniSaat("");
    } catch (err) {
      setHata("Randevu tarihi güncellenemedi: " + err.message);
    } finally {
      setErtelemeKaydediliyor(false);
    }
  }

  if (aktifSeans) {
    const guncelSeans = randevular.find((item) => item.id === aktifSeans.id) || aktifSeans;
    return (
      <SessionRoom
        randevu={guncelSeans}
        kapat={() => setAktifSeans(null)}
        onSeansBitti={seansBitisiniYakala}
      />
    );
  }

  if (aiAcik) {
    return <AiSupportChat kapat={() => setAiAcik(false)} />;
  }

  const seciliUzmanCalismaGunleri =
    seciliUzman && Array.isArray(seciliUzman.calismaGunleri) && seciliUzman.calismaGunleri.length > 0
      ? seciliUzman.calismaGunleri
      : VARSAYILAN_CALISMA_GUNLERI;

  const secilenGunKodu = tarihHaftaGunuBul(tarih);
  const secilenGunKapali =
    seciliUzman && secilenGunKodu !== null && !seciliUzmanCalismaGunleri.includes(secilenGunKodu);

  async function randevuOlustur(e) {
    e.preventDefault();
    setMesaj("");
    setHata("");

    if (!seciliUzman || !tarih || !saat || secilenGunKapali) {
      setHata("Lütfen uzmanın çalıştığı bir gün ve müsait bir saat seçin.");
      return;
    }

    try {
      const q = query(
        collection(db, "appointments"),
        where("uzmanId", "==", seciliUzman.id)
      );
      const snap = await getDocs(q);
      const cakismaVar = snap.docs
        .map((d) => d.data())
        .some((r) => r.tarih === tarih && r.saat === saat && r.status !== "iptal");

      if (cakismaVar) {
        setHata("Seçtiğiniz saat az önce doldu. Lütfen başka bir müsait saat seçin.");
        setDoluSaatler((prev) => [...prev, saat]);
        setSaat("");
        return;
      }

      await addDoc(collection(db, "appointments"), {
        danisanId: user.uid,
        danisanAdi: userData.adSoyad,
        danisanEmail: user.email || userData.email || "",
        uzmanId: seciliUzman.id,
        uzmanAdi: seciliUzman.adSoyad,
        uzmanEmail: seciliUzman.email || "",
        uzmanlik: seciliUzman.uzmanlik || "",
        tarih,
        saat,
        not: notMetni.trim(),
        status: "bekliyor",
        olusturulmaTarihi: new Date().toISOString(),
      });

      if (seciliUzman.email) {
        epostaBildirimiGonder({
          to: seciliUzman.email,
          subject: `Yeni Randevu Talebi — ${userData.adSoyad}`,
          baslik: "Yeni Randevu Talebiniz Var",
          mesaj: `${userData.adSoyad} sizinle yeni bir online seans randevusu talep etti.`,
          detaylar: [
            `Tarih: ${tarih}`,
            `Saat: ${saat}`,
            `Danışan Notu: ${notMetni.trim() || "Belirtilmedi"}`,
          ],
        });
      }

      setMesaj(`${seciliUzman.adSoyad} için ${tarih} ${saat} randevu talebiniz oluşturuldu.`);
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

  const uzmanSaatListesi =
    seciliUzman && Array.isArray(seciliUzman.musaitSaatler) && seciliUzman.musaitSaatler.length > 0
      ? seciliUzman.musaitSaatler
      : VARSAYILAN_UZMAN_SAATLERI;

  // Erteleme modalı için uzman bilgisini bul
  const ertelemeUzmani = ertelenenRandevu
    ? uzmanlar.find((u) => u.id === ertelenenRandevu.uzmanId)
    : null;
  const ertelemeSaatListesi =
    ertelemeUzmani && Array.isArray(ertelemeUzmani.musaitSaatler) && ertelemeUzmani.musaitSaatler.length > 0
      ? ertelemeUzmani.musaitSaatler
      : VARSAYILAN_UZMAN_SAATLERI;
  const ertelemeCalismaGunleri =
    ertelemeUzmani && Array.isArray(ertelemeUzmani.calismaGunleri) && ertelemeUzmani.calismaGunleri.length > 0
      ? ertelemeUzmani.calismaGunleri
      : VARSAYILAN_CALISMA_GUNLERI;
  const ertelemeGunKodu = tarihHaftaGunuBul(yeniTarih);
  const ertelemeGunKapali =
    ertelenenRandevu && ertelemeGunKodu !== null && !ertelemeCalismaGunleri.includes(ertelemeGunKodu);

  const uzmanlikSecenekleri = [
    "Tümü",
    ...Array.from(
      new Set(
        uzmanlar
          .map((u) => (u.uzmanlik || "").trim())
          .filter(Boolean)
      )
    ),
  ];

  const favoriListesi = Array.isArray(userData?.favoriUzmanlar) ? userData.favoriUzmanlar : [];

  const filtrelenmisUzmanlar = uzmanlar.filter((u) => {
    if (sadeceFavoriler && !favoriListesi.includes(u.id)) return false;
    const arama = aramaMetni.trim().toLowerCase();
    const uzmanlikUygun =
      seciliUzmanlikFiltresi === "Tümü" ||
      (u.uzmanlik || "").trim().toLowerCase() === seciliUzmanlikFiltresi.toLowerCase();
    if (!uzmanlikUygun) return false;
    if (!arama) return true;
    const metin = `${u.adSoyad || ""} ${u.uzmanlik || ""} ${u.biyografi || ""}`.toLowerCase();
    return metin.includes(arama);
  });

  return (
    <div>
      {/* Akıllı Uzman Eşleştirme Sihirbazı */}
      <ExpertMatcherModal
        acik={sihirbazAcik}
        kapat={() => setSihirbazAcik(false)}
        uzmanlar={uzmanlar}
        onProfilGor={(u) => uzmanProfiliniAc(u)}
        onRandevuAl={(u) => {
          setSeciliUzman(u);
          setTarih("");
          setSaat("");
          setMesaj("");
          setHata("");
        }}
      />

      {/* Seans Öncesi Hızlı Mesajlaşma Modalı */}
      {mesajRandevusu && (
        <AppointmentQuickChat
          randevu={mesajRandevusu}
          kapat={() => setMesajRandevusu(null)}
        />
      )}

      {/* Seans Öncesi Hazırlık Formu (Anamnez Özeti) Modalı */}
      {hazirlikRandevusu && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1210,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "520px", width: "100%", maxHeight: "88vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
                  Seans Öncesi Hazırlık Formu
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {hazirlikRandevusu.uzmanAdi} • {hazirlikRandevusu.tarih} — {hazirlikRandevusu.saat}
                </p>
              </div>
              <button type="button" onClick={() => setHazirlikRandevusu(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>

            <form onSubmit={hazirlikFormuKaydet} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Daha önce psikolojik danışmanlık / terapi desteği aldınız mı?
                <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
                  {["Evet", "Hayır"].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setOncekiDestek(sec)}
                      className={oncekiDestek === sec ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              </label>

              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Öncelikli görüşmek istediğiniz konu / sizi zorlayan durum
                <textarea
                  rows={3}
                  className="textarea-field"
                  placeholder="Örn: Son dönemde yoğun sınav/iş stresi ve uyku düzensizliği yaşıyorum..."
                  value={oncelikliKonu}
                  onChange={(e) => setOncelikliKonu(e.target.value)}
                  required
                  style={{ marginTop: "5px" }}
                />
              </label>

              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Bu görüşmeden temel beklentiniz nedir?
                <textarea
                  rows={2}
                  className="textarea-field"
                  placeholder="Örn: Kaygımı yönetmek için uygulanabilir adımlar belirlemek..."
                  value={beklenti}
                  onChange={(e) => setBeklenti(e.target.value)}
                  style={{ marginTop: "5px" }}
                />
              </label>

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "4px" }}>
                <button type="button" onClick={() => setHazirlikRandevusu(null)} className="btn btn-secondary">
                  Vazgeç
                </button>
                <button type="submit" disabled={hazirlikKaydediliyor} className="btn btn-primary">
                  {hazirlikKaydediliyor ? "Kaydediliyor..." : "Formu Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Seans Özeti & Uzman Önerileri Modalı */}
      {goruntulenenOzetRandevu && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1180,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "520px", width: "100%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
                  Seans Özeti & Öneriler
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {goruntulenenOzetRandevu.uzmanAdi} • {goruntulenenOzetRandevu.tarih} — {goruntulenenOzetRandevu.saat}
                </p>
              </div>
              <button type="button" onClick={() => setGoruntulenenOzetRandevu(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>
            <div className="card-soft" style={{ whiteSpace: "pre-wrap", fontSize: "14px", lineHeight: 1.65 }}>
              {goruntulenenOzetRandevu.uzmanOzeti}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "14px" }}>
              <button
                type="button"
                onClick={() => seansOzetiPdfYazdir(goruntulenenOzetRandevu)}
                className="btn btn-primary btn-sm"
              >
                🖨️ PDF / Yazdır
              </button>
              <button
                type="button"
                onClick={() => setGoruntulenenOzetRandevu(null)}
                className="btn btn-secondary btn-sm"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Randevu Tarih/Saat Değiştirme (Erteleme) Modalı */}
      {ertelenenRandevu && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1170,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "500px", width: "100%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
                  Randevu Tarih / Saat Değiştir
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {ertelenenRandevu.uzmanAdi} • Mevcut: {ertelenenRandevu.tarih} — {ertelenenRandevu.saat}
                </p>
              </div>
              <button type="button" onClick={() => setErtelenenRandevu(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>

            <form onSubmit={randevuErtelemeKaydet} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <label style={{ fontSize: "13px", fontWeight: 600 }}>
                Yeni Tarih (Açık günler: {uzmanGunleriEtiketi(ertelemeUzmani)})
                <input
                  type="date"
                  min={bugunStr}
                  className="input-field"
                  value={yeniTarih}
                  onChange={(e) => {
                    setYeniTarih(e.target.value);
                    setYeniSaat("");
                  }}
                  required
                  style={{ marginTop: "5px" }}
                />
              </label>

              <div>
                <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Yeni Saat {ertelemeKontrolEdiliyor && <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>(Kontrol ediliyor...)</span>}
                </div>
                {!yeniTarih ? (
                  <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-muted)" }}>
                    Müsait saatleri görmek için yeni tarihi seçin.
                  </p>
                ) : ertelemeGunKapali ? (
                  <div className="alert-error" style={{ marginBottom: 0 }}>
                    Uzman seçtiğiniz günde çalışmamaktadır. Açık günler: <strong>{uzmanGunleriEtiketi(ertelemeUzmani)}</strong>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {ertelemeSaatListesi.map((slot) => {
                      const dolu = ertelemeDoluSaatler.includes(slot);
                      const secili = yeniSaat === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={dolu}
                          onClick={() => setYeniSaat(slot)}
                          className={secili ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                          style={{
                            minWidth: "78px",
                            textDecoration: dolu ? "line-through" : "none",
                            opacity: dolu ? 0.45 : 1,
                          }}
                        >
                          {slot} {dolu ? "(Dolu)" : ""}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setErtelenenRandevu(null)} className="btn btn-secondary">
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={!yeniTarih || !yeniSaat || ertelemeGunKapali || ertelemeKaydediliyor}
                  className="btn btn-primary"
                >
                  {ertelemeKaydediliyor ? "Güncelleniyor..." : "Yeni Saati Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Uzman Profili ve Yorumlar Modalı */}
      {profilUzman && (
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
          <div className="card" style={{ maxWidth: "580px", width: "100%", maxHeight: "88vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
                  {profilUzman.adSoyad}
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--text-muted)" }}>
                  {profilUzman.uzmanlik || "Uzman"} • Çalışma Günleri: {uzmanGunleriEtiketi(profilUzman)}
                </p>
              </div>
              <button type="button" onClick={() => setProfilUzman(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
              <span className="score-tag">Yeterlilik: {profilUzman.sinavPuani ?? "-"} / 100</span>
              {profilUzman.degerlendirmeSayisi > 0 && (
                <span className="score-tag" style={{ background: "#fff6e5", color: "#9a5b00" }}>
                  ★ {profilUzman.ortalamaPuan} / 5 ({profilUzman.degerlendirmeSayisi} değerlendirme)
                </span>
              )}
            </div>

            <div className="card-soft" style={{ marginBottom: "16px" }}>
              <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "6px" }}>Hakkında</div>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--text-main)", lineHeight: "1.6", whiteSpace: "pre-wrap" }}>
                {profilUzman.biyografi?.trim()
                  ? profilUzman.biyografi
                  : "Uzman henüz kısa biyografi eklemedi."}
              </p>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>
                Açık Randevu Saatleri
              </div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(Array.isArray(profilUzman.musaitSaatler) && profilUzman.musaitSaatler.length > 0
                  ? profilUzman.musaitSaatler
                  : VARSAYILAN_UZMAN_SAATLERI
                ).map((s) => (
                  <span
                    key={s}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "12px",
                      fontWeight: 600,
                      background: "var(--bg-soft)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>
                Danışan Değerlendirmeleri ({uzmanYorumlari.length})
              </div>
              {yorumlarYukleniyor ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Yorumlar yükleniyor...</p>
              ) : uzmanYorumlari.length === 0 ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                  Henüz danışan değerlendirmesi bulunmuyor.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {uzmanYorumlari.map((y) => (
                    <div
                      key={y.id}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        padding: "10px 12px",
                        background: "var(--bg-surface)",
                        fontSize: "13px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                        <strong style={{ color: "#9a5b00" }}>{y.danisanPuani} / 5 ★</strong>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{y.tarih}</span>
                      </div>
                      {y.danisanYorumu ? (
                        <p style={{ margin: "6px 0 0", color: "var(--text-main)", lineHeight: "1.5" }}>
                          “{y.danisanYorumu}”
                        </p>
                      ) : (
                        <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                          Yorum bırakılmadan puanlandı.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setProfilUzman(null)} className="btn btn-secondary">
                Kapat
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeciliUzman(profilUzman);
                  setTarih("");
                  setSaat("");
                  setMesaj("");
                  setHata("");
                  setProfilUzman(null);
                }}
                className="btn btn-primary"
              >
                Bu Uzmandan Randevu Al
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Görüşme sonu puanlama modalı */}
      {puanlanacakSeans && (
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
          <div className="card" style={{ maxWidth: "460px", width: "100%", borderColor: "var(--primary)" }}>
            <h3 className="section-title" style={{ marginTop: 0, marginBottom: "6px", color: "var(--primary)" }}>
              Görüşmeyi Puanlayın
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "13.5px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              <strong>{puanlanacakSeans.uzmanAdi}</strong> ile gerçekleştirdiğiniz görüşmeyi 1 ile 5 arasında değerlendirin.
            </p>

            <form onSubmit={puanlamayiKaydet} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
                {[1, 2, 3, 4, 5].map((puan) => {
                  const secili = secilenPuan === puan;
                  return (
                    <button
                      key={puan}
                      type="button"
                      onClick={() => setSecilenPuan(puan)}
                      className={secili ? "btn btn-primary" : "btn btn-secondary"}
                      style={{ flex: 1, padding: "10px 6px", fontSize: "15px", fontWeight: 800 }}
                    >
                      {puan} ★
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={3}
                className="textarea-field"
                placeholder="Görüşme hakkındaki düşünceniz (isteğe bağlı)..."
                value={puanYorumu}
                onChange={(e) => setPuanYorumu(e.target.value)}
              />

              <div style={{ display: "flex", gap: "8px" }}>
                <button type="submit" disabled={puanGonderiliyor} className="btn btn-primary" style={{ flex: 1 }}>
                  {puanGonderiliyor ? "Gönderiliyor..." : "Puanı Gönder"}
                </button>
                <button
                  type="button"
                  onClick={() => setPuanlanacakSeans(null)}
                  className="btn btn-secondary"
                >
                  Atla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UpcomingSessionBanner
        randevular={randevular}
        isUzman={false}
        onSeansaGir={(r) => setAktifSeans(r)}
      />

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

      <MoodTracker />
      <WellnessTools />
      <WellnessExtraTools />
      <JournalAndGuides uzmanlar={uzmanlar} />

      <div className="section-header" style={{ marginTop: 0 }}>
        <h3 className="section-title">Onaylı Psikologlar ve Uzmanlar</h3>
        {uzmanlar.length > 0 && (
          <button
            type="button"
            onClick={() => setSihirbazAcik(true)}
            className="btn btn-primary btn-sm"
          >
            ✨ Bana Uygun Uzmanı Bul
          </button>
        )}
      </div>

      {uzmanlar.length > 0 && (
        <div
          className="card-soft"
          style={{
            marginBottom: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <input
            type="text"
            className="input-field"
            placeholder="Uzman adı, uzmanlık alanı veya biyografi ara..."
            value={aramaMetni}
            onChange={(e) => setAramaMetni(e.target.value)}
          />
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setSadeceFavoriler((prev) => !prev)}
              className={sadeceFavoriler ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
            >
              {sadeceFavoriler ? "★ Favorilerim (Açık)" : `☆ Favorilerim (${favoriListesi.length})`}
            </button>
            {uzmanlikSecenekleri.length > 2 &&
              uzmanlikSecenekleri.map((alan) => {
                const aktif = seciliUzmanlikFiltresi === alan;
                return (
                  <button
                    key={alan}
                    type="button"
                    onClick={() => setSeciliUzmanlikFiltresi(alan)}
                    className={aktif ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  >
                    {alan}
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {uzmanlar.length === 0 ? (
        <div className="card" style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Şu an aktif/onaylı uzman bulunmuyor.
        </div>
      ) : filtrelenmisUzmanlar.length === 0 ? (
        <div className="card" style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Arama veya filtre kriterlerine uygun uzman bulunamadı.
        </div>
      ) : (
        <div className="expert-grid">
          {filtrelenmisUzmanlar.map((u) => {
            const favori = favoriListesi.includes(u.id);
            return (
              <div key={u.id} className="expert-card">
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                    <h4 className="expert-name">{u.adSoyad}</h4>
                    <button
                      type="button"
                      onClick={() => favoriToggle(u.id)}
                      title={favori ? "Favorilerden çıkar" : "Favorilere ekle"}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        fontSize: "18px",
                        lineHeight: 1,
                        padding: "0 2px",
                        color: favori ? "#d48b00" : "var(--text-muted)",
                      }}
                    >
                      {favori ? "★" : "☆"}
                    </button>
                  </div>
                  <p className="expert-spec">
                    {u.uzmanlik || "Uzman"} • {uzmanGunleriEtiketi(u)}
                  </p>
                  {u.biyografi?.trim() && (
                    <p
                      style={{
                        margin: "8px 0 0",
                        fontSize: "12.5px",
                        color: "var(--text-muted)",
                        lineHeight: "1.45",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {u.biyografi}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <span className="score-tag">Yeterlilik: {u.sinavPuani ?? "-"} / 100</span>
                    {u.degerlendirmeSayisi > 0 && (
                      <span className="score-tag" style={{ background: "#fff6e5", color: "#9a5b00" }}>
                        ★ {u.ortalamaPuan} / 5 ({u.degerlendirmeSayisi})
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => uzmanProfiliniAc(u)}
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                    >
                      Profili Gör
                    </button>
                    <button
                      onClick={() => {
                        setSeciliUzman(u);
                        setTarih("");
                        setSaat("");
                        setMesaj("");
                        setHata("");
                      }}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                    >
                      Randevu Al
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {seciliUzman && (
        <section className="card" style={{ maxWidth: "520px", marginTop: "24px", borderColor: "var(--primary)" }}>
          <h4 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--primary)" }}>
            {seciliUzman.adSoyad} — Randevu Talebi
          </h4>
          <p style={{ margin: "0 0 14px", fontSize: "12.5px", color: "var(--text-muted)" }}>
            Çalışma Günleri: <strong>{uzmanGunleriEtiketi(seciliUzman)}</strong>
          </p>

          <form onSubmit={randevuOlustur} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <label style={{ fontSize: "13px", fontWeight: 600 }}>
              Tarih
              <input
                type="date"
                min={bugunStr}
                className="input-field"
                value={tarih}
                onChange={(e) => {
                  setTarih(e.target.value);
                  setSaat("");
                }}
                required
                style={{ marginTop: "5px" }}
              />
            </label>

            <div>
              <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Müsait Saatler {slotKontrolEdiliyor && <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>(Kontrol ediliyor...)</span>}
              </div>
              {!tarih ? (
                <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-muted)" }}>
                  Müsait saatleri görmek için önce tarih seçin.
                </p>
              ) : secilenGunKapali ? (
                <div className="alert-error" style={{ marginBottom: 0 }}>
                  Uzman seçtiğiniz günde hizmet vermemektedir. Açık günler: <strong>{uzmanGunleriEtiketi(seciliUzman)}</strong>
                </div>
              ) : (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {uzmanSaatListesi.map((slot) => {
                    const dolu = doluSaatler.includes(slot);
                    const secili = saat === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={dolu}
                        onClick={() => setSaat(slot)}
                        className={secili ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                        style={{
                          minWidth: "78px",
                          textDecoration: dolu ? "line-through" : "none",
                          opacity: dolu ? 0.45 : 1,
                        }}
                      >
                        {slot} {dolu ? "(Dolu)" : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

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
              <button type="submit" className="btn btn-primary" disabled={!tarih || !saat || secilenGunKapali}>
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
                  <th>Not & Özet</th>
                  <th>Değerlendirme</th>
                  <th>Durum</th>
                  <th>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {randevular.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 700 }}>{r.uzmanAdi}</td>
                    <td>{r.tarih} — {r.saat}</td>
                    <td>
                      <div>{r.not || "-"}</div>
                      {r.uzmanOzeti && (
                        <button
                          type="button"
                          onClick={() => setGoruntulenenOzetRandevu(r)}
                          className="btn btn-secondary btn-sm"
                          style={{ marginTop: "6px", borderColor: "var(--primary)", color: "var(--primary)" }}
                        >
                          📄 Uzman Özeti & Öneri
                        </button>
                      )}
                    </td>
                    <td>
                      {r.danisanPuani ? (
                        <span style={{ fontWeight: 700, color: "#9a5b00" }}>
                          {r.danisanPuani} / 5 ★
                        </span>
                      ) : r.status === "onaylandi" ? (
                        <button
                          onClick={() => {
                            setSecilenPuan(5);
                            setPuanYorumu("");
                            setPuanlanacakSeans(r);
                          }}
                          className="btn btn-secondary btn-sm"
                        >
                          Puanla
                        </button>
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
                            <a
                              href={googleTakvimLinkiOlustur(r, false)}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-secondary btn-sm"
                              style={{ textDecoration: "none" }}
                            >
                              Takvime Ekle
                            </a>
                          </>
                        )}
                        {r.status !== "iptal" && (
                          <button
                            type="button"
                            onClick={() => hazirlikModalAc(r)}
                            className="btn btn-secondary btn-sm"
                          >
                            {r.hazirlikFormu ? "📋 Formu Düzenle" : "📋 Hazırlık Formu"}
                          </button>
                        )}
                        {r.status !== "iptal" && !r.danisanPuani && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setErtelenenRandevu(r);
                                setYeniTarih(r.tarih || "");
                                setYeniSaat("");
                              }}
                              className="btn btn-secondary btn-sm"
                            >
                              Tarih Değiştir
                            </button>
                            <button
                              type="button"
                              onClick={() => danisanRandevuIptalEt(r)}
                              className="btn btn-danger btn-sm"
                            >
                              İptal Et
                            </button>
                          </>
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
