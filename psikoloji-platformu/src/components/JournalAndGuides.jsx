import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { TEMEL_REHBERLER } from "../data/psychoeducationGuides";

const GUNLUK_SABLONLARI = [
  {
    id: "serbest",
    etiket: "Serbest Yazı",
    ipucu: "Aklından geçenleri yargılamadan, olduğu gibi yazabilirsin...",
  },
  {
    id: "zorluk",
    etiket: "Zorlandığım An & Başa Çıkma",
    ipucu: "1) Bugün beni ne zorladı?\n2) O an aklımdan ne geçti?\n3) Kendime daha şefkatli yaklaşsaydım ne söylerdim?",
  },
  {
    id: "sukran",
    etiket: "İyi Gelen 3 Şey",
    ipucu: "Bugün küçük de olsa bana iyi gelen, şükran duyduğum 3 an:\n1) \n2) \n3) ",
  },
];

export default function JournalAndGuides({ uzmanlar = [] }) {
  const { user } = useAuth();
  const storageKey = user?.uid ? `meetpsychology_journal_${user.uid}` : null;

  const [aktifSekme, setAktifSekme] = useState("kapali");

  // Düşünce Günlüğü state
  const [sablonId, setSablonId] = useState("serbest");
  const [baslik, setBaslik] = useState("");
  const [icerik, setIcerik] = useState("");
  const [gunlukler, setGunlukler] = useState(() => {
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
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");

  // Rehber yazılar state
  const [seciliKategori, setSeciliKategori] = useState("Tümü");
  const [acikRehber, setAcikRehber] = useState(null);

  useEffect(() => {
    let iptal = false;
    async function yukle() {
      if (!user?.uid) return;
      try {
        const snap = await getDoc(doc(db, "aiChats", user.uid));
        if (!iptal && snap.exists() && Array.isArray(snap.data().journalEntries)) {
          setGunlukler(snap.data().journalEntries);
          if (storageKey) {
            try {
              localStorage.setItem(storageKey, JSON.stringify(snap.data().journalEntries));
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

  function sablonSec(yeniId) {
    setSablonId(yeniId);
    const s = GUNLUK_SABLONLARI.find((x) => x.id === yeniId);
    if (s && yeniId !== "serbest" && !icerik.trim()) {
      setIcerik(s.ipucu);
    }
  }

  async function gunlukGuncelleFirestore(yeniListe) {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(yeniListe));
      } catch {
        // Sessizce geç
      }
    }
    if (user?.uid) {
      await setDoc(
        doc(db, "aiChats", user.uid),
        {
          uid: user.uid,
          journalEntries: yeniListe,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  }

  async function gunlukKaydet(e) {
    e.preventDefault();
    setMesaj("");
    setHata("");
    if (!icerik.trim()) {
      setHata("Lütfen günlüğünüze bir metin yazın.");
      return;
    }

    const seciliSablon = GUNLUK_SABLONLARI.find((x) => x.id === sablonId);
    const yeniKayit = {
      id: Date.now().toString(),
      tarih: new Date().toLocaleDateString("sv-SE"),
      saat: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
      sablon: seciliSablon?.etiket || "Serbest Yazı",
      baslik: baslik.trim() || seciliSablon?.etiket || "Günlük Notu",
      icerik: icerik.trim(),
    };

    const guncel = [yeniKayit, ...gunlukler].slice(0, 40);
    setGunlukler(guncel);
    setBaslik("");
    setIcerik("");
    setKaydediliyor(true);

    try {
      await gunlukGuncelleFirestore(guncel);
      setMesaj("Günlük yazınız yalnızca size özel olarak kaydedildi.");
    } catch (err) {
      setHata("Bulut senkronizasyonu yapılamadı ancak cihazınıza kaydedildi: " + err.message);
    } finally {
      setKaydediliyor(false);
    }
  }

  async function gunlukSil(id) {
    const guncel = gunlukler.filter((g) => g.id !== id);
    setGunlukler(guncel);
    try {
      await gunlukGuncelleFirestore(guncel);
    } catch {
      // Yerel listeden silindi
    }
  }

  // Onaylı uzmanların paylaştığı rehber yazıları topla
  const uzmanRehberleri = uzmanlar.flatMap((u) =>
    Array.isArray(u.rehberYazilar)
      ? u.rehberYazilar.map((y) => ({
          id: `${u.id}_${y.id}`,
          baslik: y.baslik,
          kategori: y.kategori || "Uzman Yazısı",
          yazar: `${u.adSoyad} (${u.uzmanlik || "Uzman"})`,
          okumaSuresi: y.tarih || "Uzman Katkısı",
          ozet: (y.icerik || "").slice(0, 130) + ((y.icerik || "").length > 130 ? "..." : ""),
          icerik: y.icerik || "",
        }))
      : []
  );

  const tumRehberler = [...uzmanRehberleri, ...TEMEL_REHBERLER];
  const kategoriler = ["Tümü", ...Array.from(new Set(tumRehberler.map((r) => r.kategori)))];
  const gorunenRehberler =
    seciliKategori === "Tümü"
      ? tumRehberler
      : tumRehberler.filter((r) => r.kategori === seciliKategori);

  return (
    <section className="card" style={{ marginBottom: "26px" }}>
      {/* Rehber Okuma Modalı */}
      {acikRehber && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1250,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "620px", width: "100%", maxHeight: "88vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "10px" }}>
              <div>
                <span className="role-badge" style={{ marginBottom: "8px" }}>
                  {acikRehber.kategori}
                </span>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)", fontSize: "19px" }}>
                  {acikRehber.baslik}
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {acikRehber.yazar} • {acikRehber.okumaSuresi}
                </p>
              </div>
              <button type="button" onClick={() => setAcikRehber(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>
            <div
              className="card-soft"
              style={{
                whiteSpace: "pre-wrap",
                fontSize: "14px",
                lineHeight: 1.72,
                color: "var(--text-main)",
              }}
            >
              {acikRehber.icerik}
            </div>
          </div>
        </div>
      )}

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
            Kişisel Günlük & Psikoeğitim Rehberleri
          </h3>
          <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
            Yalnızca size özel düşünce defteri ve uzmanların hazırladığı bilgilendirici rehber yazılar.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setAktifSekme(aktifSekme === "gunluk" ? "kapali" : "gunluk")}
            className={aktifSekme === "gunluk" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
          >
            📓 Özel Günlüğüm ({gunlukler.length})
          </button>
          <button
            type="button"
            onClick={() => setAktifSekme(aktifSekme === "rehber" ? "kapali" : "rehber")}
            className={aktifSekme === "rehber" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
          >
            📚 Rehber Yazılar ({tumRehberler.length})
          </button>
        </div>
      </div>

      {/* Sekme 1: Özel Düşünce Günlüğü */}
      {aktifSekme === "gunluk" && (
        <div className="card-soft" style={{ marginTop: "16px" }}>
          <p style={{ margin: "0 0 12px", fontSize: "12.5px", color: "var(--text-muted)" }}>
            🔒 <strong>Gizlilik Güvencesi:</strong> Buraya yazdığınız günlük kayıtları veritabanı kurallarıyla kilitlidir;
            uzmanlar veya yöneticiler dahil sizden başka hiç kimse okuyamaz.
          </p>

          {mesaj && <div className="alert-success">{mesaj}</div>}
          {hata && <div className="alert-error">{hata}</div>}

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
            {GUNLUK_SABLONLARI.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => sablonSec(s.id)}
                className={sablonId === s.id ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
              >
                {s.etiket}
              </button>
            ))}
          </div>

          <form onSubmit={gunlukKaydet} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <input
              type="text"
              className="input-field"
              placeholder="Başlık (isteğe bağlı)..."
              value={baslik}
              onChange={(e) => setBaslik(e.target.value)}
            />
            <textarea
              rows={4}
              className="textarea-field"
              placeholder={GUNLUK_SABLONLARI.find((s) => s.id === sablonId)?.ipucu}
              value={icerik}
              onChange={(e) => setIcerik(e.target.value)}
            />
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" disabled={kaydediliyor} className="btn btn-primary">
                {kaydediliyor ? "Kaydediliyor..." : "Günlüğe Kaydet"}
              </button>
            </div>
          </form>

          {gunlukler.length > 0 && (
            <div style={{ marginTop: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontSize: "13px", fontWeight: 700 }}>Geçmiş Günlük Kayıtlarım</div>
              {gunlukler.map((g) => (
                <div
                  key={g.id}
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    padding: "12px 14px",
                    fontSize: "13px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <div>
                      <strong>{g.baslik}</strong>{" "}
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        • {g.tarih} {g.saat || ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => gunlukSil(g.id)}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: "4px 10px", fontSize: "11.5px" }}
                    >
                      Sil
                    </button>
                  </div>
                  <p style={{ margin: "8px 0 0", whiteSpace: "pre-wrap", lineHeight: 1.55, color: "var(--text-main)" }}>
                    {g.icerik}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sekme 2: Psikoeğitim & Uzman Rehber Yazıları */}
      {aktifSekme === "rehber" && (
        <div className="card-soft" style={{ marginTop: "16px" }}>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}>
            {kategoriler.map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => setSeciliKategori(kat)}
                className={seciliKategori === kat ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
              >
                {kat}
              </button>
            ))}
          </div>

          <div className="feature-grid">
            {gorunenRehberler.map((r) => (
              <div
                key={r.id}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div>
                  <span className="role-badge" style={{ marginBottom: "8px" }}>
                    {r.kategori}
                  </span>
                  <h4 style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: 700 }}>{r.baslik}</h4>
                  <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", lineHeight: 1.5 }}>
                    {r.ozet}
                  </p>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>{r.yazar}</span>
                  <button
                    type="button"
                    onClick={() => setAcikRehber(r)}
                    className="btn btn-secondary btn-sm"
                  >
                    Oku
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
