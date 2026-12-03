import { useState } from "react";

const ACIL_HATLAR = [
  {
    ad: "112 Acil Çağrı Merkezi",
    numara: "112",
    aciklama: "Kendinize veya bir başkasına zarar verme riski ya da acil tıbbi/psikiyatrik durumlarda 7/24 arayın.",
  },
  {
    ad: "ALO 183 Sosyal Destek Hattı",
    numara: "183",
    aciklama: "Aile, kadın, çocuk, engelli ve sosyal hizmet destek başvuruları için 7/24 ücretsiz hat.",
  },
  {
    ad: "Yeşilay Danışmanlık (YEDAM)",
    numara: "115",
    aciklama: "Bağımlılıkla mücadele ve ücretsiz psikolojik destek danışma hattı.",
  },
];

export default function CrisisSupportButton() {
  const [acik, setAcik] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setAcik(true)}
        aria-label="Acil Destek ve Kriz Yardım Hatları"
        style={{
          position: "fixed",
          bottom: "20px",
          right: "20px",
          zIndex: 1050,
          display: "inline-flex",
          alignItems: "center",
          gap: "7px",
          padding: "10px 15px",
          borderRadius: "999px",
          border: "1px solid #f3c6cd",
          background: "#b92538",
          color: "#ffffff",
          fontSize: "13px",
          fontWeight: 700,
          cursor: "pointer",
          boxShadow: "0 8px 22px rgba(185, 37, 56, 0.32)",
        }}
      >
        <span>🆘</span>
        <span>Acil Destek</span>
      </button>

      {acik && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(31, 23, 26, 0.68)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1350,
            padding: "16px",
          }}
        >
          <div className="card" style={{ maxWidth: "540px", width: "100%", maxHeight: "88vh", overflowY: "auto", borderColor: "#f3c6cd" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "12px" }}>
              <div>
                <h3 className="section-title" style={{ margin: 0, color: "var(--danger-text)" }}>
                  Acil Destek & Kriz Yardım Hatları
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  Yalnız değilsiniz. Şu an kendinizi güvende hissetmiyorsanız lütfen hemen profesyonel destek alın.
                </p>
              </div>
              <button type="button" onClick={() => setAcik(false)} className="btn btn-secondary btn-sm">
                Kapat
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
              {ACIL_HATLAR.map((hat) => (
                <div
                  key={hat.numara}
                  className="card-soft"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                    padding: "12px 14px",
                  }}
                >
                  <div style={{ flex: "1 1 240px" }}>
                    <div style={{ fontWeight: 700, fontSize: "14px" }}>{hat.ad}</div>
                    <div style={{ fontSize: "12.5px", color: "var(--text-muted)", marginTop: "3px", lineHeight: 1.45 }}>
                      {hat.aciklama}
                    </div>
                  </div>
                  <a
                    href={`tel:${hat.numara}`}
                    className="btn btn-danger btn-sm"
                    style={{ textDecoration: "none", whiteSpace: "nowrap" }}
                  >
                    📞 {hat.numara} Ara
                  </a>
                </div>
              ))}
            </div>

            <div className="card-soft" style={{ fontSize: "13px", lineHeight: 1.6 }}>
              <div style={{ fontWeight: 700, marginBottom: "6px", color: "var(--primary)" }}>
                Şu An 30 Saniyelik Sakinleşme Adımları
              </div>
              <ul style={{ margin: 0, paddingLeft: "18px", color: "var(--text-main)" }}>
                <li>Ayaklarınızı yere sağlam basın ve omuzlarınızı gevşetin.</li>
                <li>4 saniye boyunca burnunuzdan nefes alın, 4 saniye tutun, 6 saniyede yavaşça verin.</li>
                <li>Etrafınızda gördüğünüz 3 nesnenin adını içinizden söyleyin.</li>
                <li>Güvendiğiniz bir yakınınızı arayın veya yukarıdaki hatlardan birine ulaşın.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
