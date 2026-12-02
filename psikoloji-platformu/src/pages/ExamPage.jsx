import { useEffect, useState, useCallback } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { examQuestions } from "../data/examQuestions";

const SINAV_SURESI_SANIYE = 300; // 5 dakika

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

      await updateDoc(doc(db, "users", user.uid), {
        sinavPuani: puan,
        dogruSayisi,
        toplamSoru: examQuestions.length,
        sinavTamamlanmaTarihi: new Date().toISOString(),
        status: "onay_bekliyor",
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
      <div style={{ maxWidth: "600px", border: "1px solid #ddd", borderRadius: "8px", padding: "24px" }}>
        <h3>Uzman Yeterlilik Sınavı</h3>
        <p style={{ lineHeight: "1.6", fontSize: "14px" }}>
          MeetPsychology platformunda danışan kabul edebilmek için mesleki etik, KVKK ve temel klinik yaklaşımları
          ölçen yeterlilik sınavını tamamlamanız gerekmektedir.
        </p>
        <ul style={{ fontSize: "14px", lineHeight: "1.8" }}>
          <li>Toplam Soru: <strong>{examQuestions.length}</strong></li>
          <li>Süre: <strong>5 Dakika</strong></li>
          <li>Süre dolduğunda cevaplarınız otomatik olarak gönderilir.</li>
          <li>Sınav sonrasında başvurunuz yönetici onayına düşer.</li>
        </ul>
        <button
          onClick={() => setBasladi(true)}
          style={{ marginTop: "12px", padding: "12px 20px", cursor: "pointer", fontWeight: "bold" }}
        >
          Sınavı Başlat
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "700px" }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "12px 16px", background: "#f5f5f5", borderRadius: "8px", marginBottom: "20px",
        position: "sticky", top: "10px"
      }}>
        <strong>Yeterlilik Sınavı</strong>
        <span style={{ color: kalanSure <= 60 ? "crimson" : "#222", fontWeight: "bold", fontSize: "16px" }}>
          Kalan Süre: {sureFormatla(kalanSure)}
        </span>
      </div>

      {hata && <p style={{ color: "crimson" }}>{hata}</p>}

      {examQuestions.map((q, index) => (
        <div key={q.id} style={{ border: "1px solid #e0e0e0", borderRadius: "8px", padding: "16px", marginBottom: "16px" }}>
          <p style={{ fontWeight: "bold", marginBottom: "12px" }}>
            {index + 1}. {q.soru}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {q.secenekler.map((secenek, sIndex) => (
              <label key={sIndex} style={{ display: "flex", gap: "8px", alignItems: "flex-start", cursor: "pointer", fontSize: "14px" }}>
                <input
                  type="radio"
                  name={`soru-${q.id}`}
                  checked={cevaplar[q.id] === sIndex}
                  onChange={() => setCevaplar((prev) => ({ ...prev, [q.id]: sIndex }))}
                />
                <span>{secenek}</span>
              </label>
            ))}
          </div>
        </div>
      ))}

      <button
        onClick={sinaviBitir}
        disabled={gonderiliyor}
        style={{ padding: "12px 24px", cursor: "pointer", fontWeight: "bold" }}
      >
        {gonderiliyor ? "Kaydediliyor..." : "Sınavı Bitir ve Gönder"}
      </button>
    </div>
  );
}
