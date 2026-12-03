import { useState } from "react";
import { TEMEL_REHBERLER } from "../data/psychoeducationGuides";

export default function LandingPage({
  onAuthAc,
  tema,
  temaDegistir,
  yaziBoyutu,
  yaziBoyutuDegistir,
  pwaKurulabilir,
  pwaKur,
}) {
  const [seciliRehber, setSeciliRehber] = useState(null);
  const adimlar = [
    {
      no: "01",
      baslik: "Güvenle Kayıt Olun",
      aciklama:
        "KVKK güvencesiyle saniyeler içinde danışan hesabı açın veya uzman olarak 20 soruluk yeterlilik sınavıyla doğrulama sürecini tamamlayın.",
    },
    {
      no: "02",
      baslik: "Uzmanınızı ve Saatinizi Seçin",
      aciklama:
        "85+ yeterlilik barajını geçmiş onaylı uzmanları uzmanlık alanına göre filtreleyin, yorumları inceleyin ve açık saat dilimlerinden randevu alın.",
    },
    {
      no: "03",
      baslik: "Canlı Seans & Günlük Takip",
      aciklama:
        "Kayıt altına alınmayan güvenli görüntülü görüşmeye katılın; seans dışında duygu durumu takibi, nefes egzersizi ve 7/24 AI ön-destek araçlarını kullanın.",
    },
  ];

  const ozellikler = [
    {
      baslik: "Doğrulanmış Uzman Kadrosu",
      aciklama: "Yalnızca süreli mesleki etik ve klinik yeterlilik sınavından 85 ve üzeri puan alan uzmanlar danışan kabul edebilir.",
    },
    {
      baslik: "Görüntülü Görüşme & Seans Özeti",
      aciklama: "50 dakikalık canlı WebRTC seans odası, anlık mesajlaşma ve seans sonrası uzmanın bıraktığı kişisel öneriler.",
    },
    {
      baslik: "İyi Oluş Araçları",
      aciklama: "Günlük duygu durumu takibi (Mood Tracker), animasyonlu 4-7-8 / Kutu Nefesi egzersizleri ve farkındalık ölçekleri.",
    },
    {
      baslik: "7/24 Psikolojik Ön-Destek AI",
      aciklama: "Bir uzmanla görüşmeye henüz hazır hissetmediğinizde yalnızca duygusal destek odaklı yapay zeka asistanıyla konuşun.",
    },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark">MP</div>
          <div>
            <div className="brand-title">MeetPsychology</div>
            <div className="brand-sub">Online Psikolojik Danışmanlık & İyi Oluş Platformu</div>
          </div>
        </div>

        <div className="user-pill-row">
          {pwaKurulabilir && (
            <button type="button" onClick={pwaKur} className="btn btn-secondary btn-sm">
              📲 Uygulamayı Kur
            </button>
          )}
          {yaziBoyutuDegistir && (
            <button
              type="button"
              onClick={yaziBoyutuDegistir}
              title="Yazı boyutunu değiştir"
              className="btn btn-secondary btn-sm"
            >
              {yaziBoyutu === "large" ? "A-" : "A+"}
            </button>
          )}
          <button type="button" onClick={temaDegistir} className="btn btn-secondary btn-sm">
            {tema === "dark" ? "☀️ Açık Tema" : "🌙 Koyu Tema"}
          </button>
          <button
            type="button"
            onClick={() => onAuthAc(true, "danisan")}
            className="btn btn-secondary btn-sm"
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => onAuthAc(false, "danisan")}
            className="btn btn-primary btn-sm"
          >
            Hemen Başla
          </button>
        </div>
      </header>

      <section className="hero-card">
        <div style={{ maxWidth: "700px" }}>
          <div
            style={{
              display: "inline-block",
              padding: "5px 12px",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.14)",
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.03em",
              marginBottom: "14px",
            }}
          >
            KVKK Uyumlu • Doğrulanmış Uzmanlar • 7/24 Ön-Destek
          </div>

          <h1 style={{ margin: "0 0 14px", fontSize: "clamp(26px, 4vw, 38px)", fontWeight: 800, lineHeight: 1.2 }}>
            Kendinizi iyi hissetme yolculuğunda güvenilir uzmanlarla buluşun.
          </h1>

          <p style={{ margin: "0 0 24px", fontSize: "15.5px", lineHeight: 1.65, color: "rgba(255, 255, 255, 0.88)" }}>
            MeetPsychology; yeterlilik sınavından geçmiş uzmanlarla kayıt tutulmayan canlı görüntülü seansları, günlük
            duygu durumu takibini, nefes egzersizlerini ve psikoloji odaklı yapay zeka ön-desteğini tek çatı altında sunar.
          </p>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => onAuthAc(false, "danisan")}
              className="btn btn-light"
              style={{ padding: "12px 20px", fontSize: "14px" }}
            >
              Danışan Olarak Başla
            </button>
            <button
              type="button"
              onClick={() => onAuthAc(false, "uzman")}
              className="btn"
              style={{
                padding: "12px 20px",
                fontSize: "14px",
                background: "rgba(255, 255, 255, 0.14)",
                color: "#fff",
                borderColor: "rgba(255, 255, 255, 0.3)",
              }}
            >
              Psikolog / Uzman Başvurusu
            </button>
          </div>
        </div>
      </section>

      <section style={{ marginBottom: "32px" }}>
        <div className="section-header" style={{ marginTop: 0 }}>
          <h2 className="section-title">Nasıl Çalışır?</h2>
        </div>
        <div className="feature-grid">
          {adimlar.map((a) => (
            <div key={a.no} className="card">
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 800,
                  color: "var(--primary)",
                  background: "var(--bg-accent-soft)",
                  display: "inline-block",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  marginBottom: "10px",
                }}
              >
                Adım {a.no}
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: "16.5px", fontWeight: 700 }}>{a.baslik}</h3>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--text-muted)", lineHeight: 1.6 }}>
                {a.aciklama}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ marginBottom: "32px" }}>
        <div className="section-header">
          <h2 className="section-title">Neden MeetPsychology?</h2>
        </div>
        <div className="feature-grid">
          {ozellikler.map((o) => (
            <div key={o.baslik} className="card-soft">
              <h3 style={{ margin: "0 0 6px", fontSize: "15.5px", fontWeight: 700, color: "var(--primary)" }}>
                {o.baslik}
              </h3>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--text-muted)", lineHeight: 1.6 }}>
                {o.aciklama}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ marginBottom: "32px" }}>
        <div className="section-header">
          <h2 className="section-title">Psikoeğitim & Farkındalık Rehberleri</h2>
        </div>
        <div className="feature-grid">
          {TEMEL_REHBERLER.map((r) => (
            <div
              key={r.id}
              className="card"
              style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "12px" }}
            >
              <div>
                <span className="role-badge" style={{ marginBottom: "8px" }}>
                  {r.kategori}
                </span>
                <h3 style={{ margin: "0 0 6px", fontSize: "15.5px", fontWeight: 700 }}>{r.baslik}</h3>
                <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", lineHeight: 1.55 }}>
                  {r.ozet}
                </p>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{r.okumaSuresi}</span>
                <button
                  type="button"
                  onClick={() => setSeciliRehber(r)}
                  className="btn btn-secondary btn-sm"
                >
                  Rehberi Oku
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {seciliRehber && (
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
                  {seciliRehber.kategori}
                </span>
                <h3 className="section-title" style={{ margin: 0, color: "var(--primary)", fontSize: "19px" }}>
                  {seciliRehber.baslik}
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {seciliRehber.yazar} • {seciliRehber.okumaSuresi}
                </p>
              </div>
              <button type="button" onClick={() => setSeciliRehber(null)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>
            <div className="card-soft" style={{ whiteSpace: "pre-wrap", fontSize: "14px", lineHeight: 1.72 }}>
              {seciliRehber.icerik}
            </div>
          </div>
        </div>
      )}

      <footer
        className="card-soft"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          fontSize: "12.5px",
          color: "var(--text-muted)",
        }}
      >
        <span>© {new Date().getFullYear()} MeetPsychology • Görüşmeler KVKK gereği kayıt altına alınmaz.</span>
        <span>Acil kriz durumlarında lütfen <strong>112 Acil Çağrı Merkezi</strong> ile iletişime geçin.</span>
      </footer>
    </div>
  );
}
