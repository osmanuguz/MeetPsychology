import { useEffect, useState, useCallback } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { examQuestions } from "../data/examQuestions";

const SINAV_SURESI_SANIYE = 900;
const GECME_NOTU = 85;

export default function ExamPage() {
  const { user, refreshUserData } = useAuth();
  const [basladi, setBasladi] = useState(false);
  const [kalanSure, setKalanSure] = useState(SINAV_SURESI_SANIYE);
  const [cevaplar, setCevaplar] = useState({});
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState("");

  const sinaviBitir = useCallback(async () => {
    if (gonderiliyor || !user) return;
    setGonderiliyor(true);
    setHata("");

    try {
      let dogruSayisi = 0;
      examQuestions.forEach((q) => {
        if (cevaplar[q.id] === q.dogruCevap) {
          dogruSayisi += 1;
        }
      });

      const puan = Math.round((dogruSayisi / examQuestions.length) * 100);
      const yeniDurum = puan >= GECME_NOTU ? "aktif" : "reddedildi";

      await updateDoc(doc(db, "users", user.uid), {
        sinavPuani: puan,
        dogruSayisi,
        toplamSoru: examQuestions.length,
        sinavTamamlanmaTarihi: new Date().toISOString(),
        status: yeniDurum,
      });

      await refreshUserData();
    } catch (err) {
      setHata("Sınav kaydedilirken hata oluştu: " + err.message);
      setGonderiliyor(false);
    }
  }, [cevaplar, gonderiliyor, user, refreshUserData]);

  useEffect(() => {
    if (!basladi || gonderiliyor) return;

    if (kalanSure <= 0) {
      sinaviBitir();
      return;
    }

    const timer = setInterval(() => {
      setKalanSure((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [basladi, kalanSure, gonderiliyor, sinaviBitir]);

  function sureFormatla(saniye) {
    const dk = Math.floor(saniye / 60);
    const sn = saniye % 60;
    return `${String(dk).padStart(2, "0")}:${String(sn).padStart(2, "0")}`;
  }

  if (!basladi) {
    return (
      <div className="card" style={{ maxWidth: "640px", margin: "0 auto" }}>
        <h3 className="page-heading">Uzman Yeterlilik Sınavı</h3>
        <p className="page-subtitle">
          MeetPsychology platformunda danışan kabul edebilmek ve randevu alabilmek için mesleki etik, KVKK ve temel
          klinik yaklaşımları ölçen yeterlilik sınavını geçmeniz gerekmektedir.
        </p>
        <div className="card-soft" style={{ marginBottom: "20px" }}>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: "1.9", color: "var(--text-muted)" }}>
            <li>Toplam Soru: <strong style={{ color: "var(--text-main)" }}>{examQuestions.length}</strong> (Her soru 5 puan)</li>
            <li>Süre: <strong style={{ color: "var(--text-main)" }}>15 Dakika</strong></li>
            <li>Geçme Barajı: <strong style={{ color: "var(--text-main)" }}>{GECME_NOTU} / 100</strong> (En az 17 doğru)</li>
            <li><strong style={{ color: "var(--primary)" }}>85 ve üzeri</strong> puan aldığınızda hesabınız otomatik olarak aktif edilir.</li>
          </ul>
        </div>
        <button onClick={() => setBasladi(true)} className="btn btn-primary" style={{ padding: "12px 22px" }}>
          Sınavı Başlat
        </button>
      </div>
    );
  }

  const cevaplananSayisi = Object.keys(cevaplar).length;

  return (
    <div style={{ maxWidth: "780px", margin: "0 auto" }}>
      <div className="card" style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "14px 20px", marginBottom: "20px",
        position: "sticky", top: "12px", zIndex: 20
      }}>
        <strong style={{ fontSize: "14.5px" }}>
          Yeterlilik Sınavı ({cevaplananSayisi}/{examQuestions.length} cevaplandı)
        </strong>
        <span style={{
          color: kalanSure <= 120 ? "var(--danger-text)" : "var(--primary)",
          fontWeight: 800, fontSize: "16px"
        }}>
          Kalan Süre: {sureFormatla(kalanSure)}
        </span>
      </div>

      {hata && <div className="alert-error">{hata}</div>}

      {examQuestions.map((q, index) => (
        <div key={q.id} className="card" style={{ marginBottom: "14px", padding: "20px" }}>
          <p style={{ fontWeight: 700, margin: "0 0 12px", fontSize: "14.5px", lineHeight: "1.5" }}>
            {index + 1}. {q.soru}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {q.secenekler.map((secenek, sIndex) => {
              const secili = cevaplar[q.id] === sIndex;
              return (
                <label
                  key={sIndex}
                  style={{
                    display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer",
                    fontSize: "13.5px", padding: "10px 12px", borderRadius: "8px",
                    border: `1px solid ${secili ? "var(--primary)" : "var(--border)"}`,
                    background: secili ? "var(--bg-accent-soft)" : "var(--bg-surface)",
                  }}
                >
                  <input
                    type="radio"
                    name={`soru-${q.id}`}
                    checked={secili}
                    onChange={() => setCevaplar((prev) => ({ ...prev, [q.id]: sIndex }))}
                    style={{ marginTop: "2px" }}
                  />
                  <span>{secenek}</span>
                </label>
              );
            })}
          </div>
        </div>
      ))}

      <button
        onClick={sinaviBitir}
        disabled={gonderiliyor}
        className="btn btn-primary"
        style={{ padding: "13px 26px", marginTop: "6px" }}
      >
        {gonderiliyor ? "Değerlendiriliyor..." : "Sınavı Bitir ve Sonucu Gör"}
      </button>
    </div>
  );
}
