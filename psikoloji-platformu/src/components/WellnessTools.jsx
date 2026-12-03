import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";

const NEFES_MODLARI = {
  "4-7-8": {
    ad: "4-7-8 Rahatlama Nefesi",
    aciklama: "Sinir sistemini sakinleştirmek ve kaygıyı azaltmak için 4 sn al, 7 sn tut, 8 sn yavaşça ver.",
    asamalar: [
      { etiket: "Nefes Al", sure: 4, olcek: 1.22 },
      { etiket: "Nefesini Tut", sure: 7, olcek: 1.22 },
      { etiket: "Yavaşça Ver", sure: 8, olcek: 0.86 },
    ],
  },
  kutu: {
    ad: "Kutu Nefesi (4-4-4-4)",
    aciklama: "Odaklanmayı artırmak ve zihni dengelemek için eşit 4 saniyelik döngüler.",
    asamalar: [
      { etiket: "Nefes Al", sure: 4, olcek: 1.22 },
      { etiket: "Tut", sure: 4, olcek: 1.22 },
      { etiket: "Nefes Ver", sure: 4, olcek: 0.86 },
      { etiket: "Bekle", sure: 4, olcek: 0.86 },
    ],
  },
};

const OLCEK_SORULARI = [
  "Son bir haftada beklenmedik gelişmeler nedeniyle kendinizi ne sıklıkla gergin veya bunalmış hissettiniz?",
  "Günlük sorumluluklarınızı kontrol etmekte ne sıklıkla zorlandığınızı düşündünüz?",
  "Zihninizi dinlendirmekte veya uykuya geçişte ne sıklıkla güçlük yaşadınız?",
  "Gün içinde enerjinizin veya motivasyonunuzun düştüğünü ne sıklıkla hissettiniz?",
  "Sorunlarla başa çıkma konusunda kendinize olan güveninizin azaldığını ne sıklıkla hissettiniz?",
];

const SIKLIK_SECENEKLERI = [
  { deger: 0, etiket: "Hiçbir zaman" },
  { deger: 1, etiket: "Nadiren" },
  { deger: 2, etiket: "Bazen" },
  { deger: 3, etiket: "Sık sık" },
  { deger: 4, etiket: "Her zaman" },
];

function sonucYorumla(toplam) {
  if (toplam <= 6) {
    return {
      seviye: "Dengeli / Düşük Stres",
      renk: "var(--success-text)",
      arkaPlan: "var(--success-bg)",
      oneri: "Genel stres düzeyiniz dengeli görünüyor. Mevcut uyku, mola ve nefes rutinlerinizi koruyabilirsiniz.",
    };
  }
  if (toplam <= 13) {
    return {
      seviye: "Orta Düzey Yüklenme",
      renk: "#9a5b00",
      arkaPlan: "#fff6e5",
      oneri: "Son günlerde zihinsel yükünüz artmış olabilir. Günlük 3-4 döngü nefes egzersizi ve duygu takibi rahatlamanıza yardımcı olabilir.",
    };
  }
  return {
    seviye: "Yüksek Stres Yükü",
    renk: "var(--danger-text)",
    arkaPlan: "var(--danger-bg)",
    oneri: "Yoğun bir stres döneminden geçiyor olabilirsiniz. Platformdaki onaylı bir uzmandan randevu alarak profesyonel destek değerlendirmeniz önerilir.",
  };
}

export default function WellnessTools() {
  const { user } = useAuth();
  const storageKey = user?.uid ? `meetpsychology_assessments_${user.uid}` : null;

  const [aktifSekme, setAktifSekme] = useState("kapali");

  // Nefes egzersizi state
  const [nefesModu, setNefesModu] = useState("4-7-8");
  const [calisiyor, setCalisiyor] = useState(false);
  const [asamaIndex, setAsamaIndex] = useState(0);
  const [kalanSn, setKalanSn] = useState(NEFES_MODLARI["4-7-8"].asamalar[0].sure);
  const [tamamlananTur, setTamamlananTur] = useState(0);

  // Öz-değerlendirme state
  const [cevaplar, setCevaplar] = useState({});
  const [sonucGecmisi, setSonucGecmisi] = useState(() => {
    if (storageKey) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // Sessizce geç
      }
    }
    return [];
  });
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState("");

  // Firestore'dan öz-değerlendirme geçmişini senkronize et
  useEffect(() => {
    let iptal = false;
    async function yukle() {
      if (!user?.uid) return;
      try {
        const snap = await getDoc(doc(db, "aiChats", user.uid));
        if (!iptal && snap.exists() && Array.isArray(snap.data().assessments)) {
          setSonucGecmisi(snap.data().assessments);
          if (storageKey) {
            try {
              localStorage.setItem(storageKey, JSON.stringify(snap.data().assessments));
            } catch {
              // Sessizce geç
            }
          }
        }
      } catch {
        // Yerel kayıtla devam et
      }
    }
    yukle();
    return () => {
      iptal = true;
    };
  }, [user?.uid, storageKey]);

  // Nefes sayacı döngüsü
  useEffect(() => {
    if (!calisiyor) return;
    const mod = NEFES_MODLARI[nefesModu];

    const timer = setTimeout(() => {
      if (kalanSn > 1) {
        setKalanSn((prev) => prev - 1);
      } else {
        const sonrakiIndex = (asamaIndex + 1) % mod.asamalar.length;
        if (sonrakiIndex === 0) {
          setTamamlananTur((prev) => prev + 1);
        }
        setAsamaIndex(sonrakiIndex);
        setKalanSn(mod.asamalar[sonrakiIndex].sure);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [calisiyor, kalanSn, asamaIndex, nefesModu]);

  function nefesModuDegistir(yeniMod) {
    setCalisiyor(false);
    setNefesModu(yeniMod);
    setAsamaIndex(0);
    setKalanSn(NEFES_MODLARI[yeniMod].asamalar[0].sure);
    setTamamlananTur(0);
  }

  function nefesSifirla() {
    setCalisiyor(false);
    setAsamaIndex(0);
    setKalanSn(NEFES_MODLARI[nefesModu].asamalar[0].sure);
    setTamamlananTur(0);
  }

  async function olcegiHesapla(e) {
    e.preventDefault();
    setHata("");

    if (Object.keys(cevaplar).length < OLCEK_SORULARI.length) {
      setHata("Lütfen tüm soruları yanıtlayın.");
      return;
    }

    const toplam = Object.values(cevaplar).reduce((acc, v) => acc + Number(v), 0);
    const yorum = sonucYorumla(toplam);
    const yeniKayit = {
      id: Date.now().toString(),
      tarih: new Date().toLocaleDateString("sv-SE"),
      puan: toplam,
      maksPuan: OLCEK_SORULARI.length * 4,
      seviye: yorum.seviye,
      oneri: yorum.oneri,
    };

    const guncel = [yeniKayit, ...sonucGecmisi].slice(0, 12);
    setSonucGecmisi(guncel);
    setCevaplar({});

    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(guncel));
      } catch {
        // Sessizce geç
      }
    }

    if (user?.uid) {
      setKaydediliyor(true);
      try {
        await setDoc(
          doc(db, "aiChats", user.uid),
          {
            uid: user.uid,
            assessments: guncel,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // Yerel kayıt korundu
      } finally {
        setKaydediliyor(false);
      }
    }
  }

  const aktifMod = NEFES_MODLARI[nefesModu];
  const aktifAsama = aktifMod.asamalar[asamaIndex];

  return (
    <section className="card" style={{ marginBottom: "26px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h3 className="section-title" style={{ fontSize: "17px", marginBottom: "3px" }}>
            Rahatlama & Öz-Değerlendirme Araçları
          </h3>
          <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
            Anlık kaygı yönetimi için rehberli nefes egzersizi ve haftalık stres farkındalık testi.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setAktifSekme(aktifSekme === "nefes" ? "kapali" : "nefes")}
            className={aktifSekme === "nefes" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
          >
            🌬️ Nefes Egzersizi
          </button>
          <button
            type="button"
            onClick={() => setAktifSekme(aktifSekme === "olcek" ? "kapali" : "olcek")}
            className={aktifSekme === "olcek" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
          >
            📋 Öz-Değerlendirme Testi
          </button>
        </div>
      </div>

      {/* Sekme 1: Nefes Egzersizi */}
      {aktifSekme === "nefes" && (
        <div className="card-soft" style={{ marginTop: "16px" }}>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
            {Object.entries(NEFES_MODLARI).map(([anahtar, m]) => (
              <button
                key={anahtar}
                type="button"
                onClick={() => nefesModuDegistir(anahtar)}
                className={nefesModu === anahtar ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
              >
                {m.ad}
              </button>
            ))}
          </div>

          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--text-muted)" }}>
            {aktifMod.aciklama}
          </p>

          <div style={{ padding: "14px 0", textAlign: "center" }}>
            <div
              className="breathing-orb"
              style={{
                transform: `scale(${calisiyor ? aktifAsama.olcek : 1})`,
              }}
            >
              <div style={{ fontSize: "14px", fontWeight: 700 }}>
                {calisiyor ? aktifAsama.etiket : "Hazır"}
              </div>
              <div style={{ fontSize: "28px", fontWeight: 800, marginTop: "2px" }}>
                {calisiyor ? `${kalanSn} sn` : "Başlat"}
              </div>
            </div>

            <div style={{ fontSize: "12.5px", color: "var(--text-muted)", marginTop: "10px" }}>
              Tamamlanan Döngü: <strong>{tamamlananTur}</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginTop: "14px" }}>
              <button
                type="button"
                onClick={() => setCalisiyor((prev) => !prev)}
                className="btn btn-primary"
              >
                {calisiyor ? "Duraklat" : "Egzersizi Başlat"}
              </button>
              <button type="button" onClick={nefesSifirla} className="btn btn-secondary">
                Sıfırla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sekme 2: Kısa Öz-Değerlendirme Ölçeği */}
      {aktifSekme === "olcek" && (
        <div className="card-soft" style={{ marginTop: "16px" }}>
          <p style={{ margin: "0 0 14px", fontSize: "12.5px", color: "var(--text-muted)", lineHeight: 1.5 }}>
            <strong>Bilgilendirme:</strong> Bu kısa farkındalık ölçeği klinik tanı koymaz; yalnızca son haftadaki stres
            yükünüzü gözlemlemenize yardımcı olur.
          </p>

          {hata && <div className="alert-error">{hata}</div>}

          <form onSubmit={olcegiHesapla} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {OLCEK_SORULARI.map((soru, idx) => (
              <div
                key={idx}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  padding: "12px 14px",
                }}
              >
                <div style={{ fontSize: "13.5px", fontWeight: 600, marginBottom: "10px" }}>
                  {idx + 1}. {soru}
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {SIKLIK_SECENEKLERI.map((sec) => {
                    const secili = cevaplar[idx] === sec.deger;
                    return (
                      <button
                        key={sec.deger}
                        type="button"
                        onClick={() => setCevaplar((prev) => ({ ...prev, [idx]: sec.deger }))}
                        className={secili ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                      >
                        {sec.etiket}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" disabled={kaydediliyor} className="btn btn-primary">
                {kaydediliyor ? "Kaydediliyor..." : "Sonucu Hesapla ve Kaydet"}
              </button>
            </div>
          </form>

          {sonucGecmisi.length > 0 && (
            <div style={{ marginTop: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ fontSize: "13px", fontWeight: 700 }}>Son Değerlendirmeleriniz</div>
              {sonucGecmisi.slice(0, 5).map((k) => {
                const y = sonucYorumla(k.puan);
                return (
                  <div
                    key={k.id}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      padding: "10px 12px",
                      fontSize: "13px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong>{k.tarih}</strong>
                      <span
                        className="status-pill"
                        style={{ background: y.arkaPlan, color: y.renk }}
                      >
                        {k.puan} / {k.maksPuan} • {k.seviye}
                      </span>
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: "12.5px", color: "var(--text-muted)", lineHeight: 1.5 }}>
                      {k.oneri}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
