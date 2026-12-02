export default function KvkkModal({ acik, kapat }) {
  if (!acik) return null;

  return (
    <div style={{
      position: "fixed", inset: 0, backgroundColor: "rgba(31, 23, 26, 0.65)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
    }}>
      <div className="card" style={{
        maxWidth: "600px", maxHeight: "82vh", overflowY: "auto", width: "100%"
      }}>
        <h3 className="section-title" style={{ marginTop: 0, marginBottom: "14px" }}>
          KVKK Aydınlatma Metni ve Yasal Bilgilendirme
        </h3>
        <p style={{ fontSize: "13.5px", lineHeight: "1.65", color: "var(--text-muted)" }}>
          <strong style={{ color: "var(--text-main)" }}>1. Veri Sorumlusu ve İşleme Amacı:</strong> 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK)
          kapsamında; ad-soyad, iletişim bilgileri, uzmanlık/sınav verileri ile online danışmanlık sürecinde
          paylaşılan veriler yalnızca danışmanlık hizmetinin yürütülmesi ve güvenliğinin sağlanması amacıyla işlenir.
        </p>
        <p style={{ fontSize: "13.5px", lineHeight: "1.65", color: "var(--text-muted)" }}>
          <strong style={{ color: "var(--text-main)" }}>2. Özel Nitelikli Kişisel Veriler (Sağlık Verisi):</strong> Görüşme içerikleri ve psikolojik
          danışmanlık verileri KVKK m.6 kapsamında özel nitelikli kişisel veridir. Açık rızanız olmadan üçüncü
          kişilerle paylaşılmaz. Görüntülü görüşmeler kayıt altına alınmaz.
        </p>
        <p style={{ fontSize: "13.5px", lineHeight: "1.65", color: "var(--text-muted)" }}>
          <strong style={{ color: "var(--text-main)" }}>3. Acil Durum Uyarısı:</strong> Bu platform acil tıbbi müdahale veya kriz hattı değildir.
          Kendinize veya bir başkasına zarar verme riski ya da acil tıbbi durumlarda lütfen derhal <strong>112 Acil Çağrı Merkezi</strong> ile iletişime geçiniz.
        </p>
        <p style={{ fontSize: "13.5px", lineHeight: "1.65", color: "var(--text-muted)" }}>
          <strong style={{ color: "var(--text-main)" }}>4. Haklarınız:</strong> KVKK m.11 uyarınca verilerinizin silinmesini, düzeltilmesini veya
          işlenip işlenmediğini öğrenmeyi her zaman talep edebilirsiniz.
        </p>
        <button onClick={kapat} className="btn btn-primary" style={{ marginTop: "10px" }}>
          Okudum, Kapat
        </button>
      </div>
    </div>
  );
}
