import { useEffect, useState } from "react";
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
import MediaPermissionCheck from "../components/MediaPermissionCheck";
import SessionRoom from "./SessionRoom";
import AiSupportChat from "./AiSupportChat";

const VARSAYILAN_UZMAN_SAATLERI = ["10:00", "11:00", "14:00", "15:00", "16:00"];

export default function ClientDashboard() {
  const { user, userData } = useAuth();
  const [uzmanlar, setUzmanlar] = useState([]);
  const [randevular, setRandevular] = useState([]);
  const [seciliUzman, setSeciliUzman] = useState(null);
  const [aktifSeans, setAktifSeans] = useState(null);
  const [aiAcik, setAiAcik] = useState(false);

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
        setRandevular(liste);
      },
      (err) => {
        setHata("Randevular yüklenemedi: " + err.message);
      }
    );

    return () => unsub();
  }, [user.uid]);

  // Seçili uzman ve tarih için dolu saatleri kontrol et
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

  function seansBitisiniYakala(bitenRandevu) {
    setMesaj("Görüşme sonlandırıldı.");
    if (!bitenRandevu?.danisanPuani) {
      setSecilenPuan(5);
      setPuanYorumu("");
      setPuanlanacakSeans(bitenRandevu);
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

  async function randevuOlustur(e) {
    e.preventDefault();
    setMesaj("");
    setHata("");

    if (!seciliUzman || !tarih || !saat) {
      setHata("Lütfen uzman, tarih ve müsait bir saat seçin.");
      return;
    }

    try {
      // Son çakışma kontrolü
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
        uzmanId: seciliUzman.id,
        uzmanAdi: seciliUzman.adSoyad,
        uzmanlik: seciliUzman.uzmanlik || "",
        tarih,
        saat,
        not: notMetni.trim(),
        status: "bekliyor",
        olusturulmaTarihi: new Date().toISOString(),
      });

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

  return (
    <div>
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
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <span className="score-tag">Yeterlilik: {u.sinavPuani ?? "-"} / 100</span>
                  {u.degerlendirmeSayisi > 0 && (
                    <span className="score-tag" style={{ background: "#fff6e5", color: "#9a5b00" }}>
                      ★ {u.ortalamaPuan} / 5 ({u.degerlendirmeSayisi})
                    </span>
                  )}
                </div>
                <button
                  onClick={() => {
                    setSeciliUzman(u);
                    setTarih("");
                    setSaat("");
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
        <section className="card" style={{ maxWidth: "520px", marginTop: "24px", borderColor: "var(--primary)" }}>
          <h4 style={{ margin: "0 0 14px", fontSize: "16px", fontWeight: 700, color: "var(--primary)" }}>
            {seciliUzman.adSoyad} — Randevu Talebi
          </h4>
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
              <button type="submit" className="btn btn-primary" disabled={!tarih || !saat}>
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
                  <th>Değerlendirme</th>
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
