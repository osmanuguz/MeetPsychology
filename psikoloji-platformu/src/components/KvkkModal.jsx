export default function KvkkModal({ acik, kapat }) {
  if (!acik) return null;

  return (
    <div style={{
      position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.6)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000
    }}>
      <div style={{
        background: "#fff", color: "#222", padding: "24px", borderRadius: "8px",
        maxWidth: "600px", maxHeight: "80vh", overflowY: "auto", fontFamily: "sans-serif"
      }}>
        <h3>KVKK Aydınlatma Metni ve Yasal Bilgilendirme</h3>
        <p style={{ fontSize: "14px", lineHeight: "1.6" }}>
          <strong>1. Veri Sorumlusu ve İşleme Amacı:</strong> 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK)
          kapsamında; ad-soyad, iletişim bilgileri, uzmanlık/sınav verileri ile online danışmanlık sürecinde
          paylaşılan veriler yalnızca danışmanlık hizmetinin yürütülmesi ve güvenliğinin sağlanması amacıyla işlenir.
        </p>
        <p style={{ fontSize: "14px", lineHeight: "1.6" }}>
          <strong>2. Özel Nitelikli Kişisel Veriler (Sağlık Verisi):</strong> Görüşme içerikleri ve psikolojik
          danışmanlık verileri KVKK m.6 kapsamında özel nitelikli kişisel veridir. Açık rızanız olmadan üçüncü
          kişilerle paylaşılmaz. Görüntülü görüşmeler kayıt altına alınmaz.
        </p>
        <p style={{ fontSize: "14px", lineHeight: "1.6" }}>
          <strong>3. Acil Durum Uyarısı:</strong> Bu platform acil tıbbi müdahale veya kriz hattı değildir.
          Kendinize veya bir başkasına zarar verme riski ya da acil tıbbi durumlarda lütfen derhal <strong>112 Acil Çağrı Merkezi</strong> ile iletişime geçiniz.
        </p>
        <p style={{ fontSize: "14px", lineHeight: "1.6" }}>
          <strong>4. Haklarınız:</strong> KVKK m.11 uyarınca verilerinizin silinmesini, düzeltilmesini veya
          işlenip işlenmediğini öğrenmeyi her zaman talep edebilirsiniz.
        </p>
        <button
          onClick={kapat}
          style={{ marginTop: "12px", padding: "10px 18px", cursor: "pointer" }}
        >
          Okudum, Kapat
        </button>
      </div>
    </div>
  );
}
