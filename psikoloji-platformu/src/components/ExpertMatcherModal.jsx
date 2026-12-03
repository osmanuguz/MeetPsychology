import { useState } from "react";
import { VARSAYILAN_CALISMA_GUNLERI } from "../utils/calendar";

const KONU_SECENEKLERI = [
  {
    id: "kaygi",
    etiket: "Kaygı, Stres ve Panik",
    anahtarlar: ["kaygı", "anksiyete", "stres", "panik", "bdt", "klinik"],
  },
  {
    id: "iliski",
    etiket: "İlişki, Çift ve Aile",
    anahtarlar: ["aile", "çift", "ilişki", "evlilik", "iletişim"],
  },
  {
    id: "duygudurum",
    etiket: "Üzüntü, Motivasyon ve Özgüven",
    anahtarlar: ["depresyon", "özgüven", "duygu", "klinik", "pdr", "bireysel"],
  },
  {
    id: "is",
    etiket: "Sınav, Kariyer ve Tükenmişlik",
    anahtarlar: ["sınav", "kariyer", "pdr", "tükenmişlik", "iş", "odak"],
  },
  {
    id: "genel",
    etiket: "Genel Psikolojik Destek",
    anahtarlar: ["psikolog", "danışman", "pdr", "terapi", "klinik"],
  },
];

const GUN_TERCIHLERI = [
  { id: "farketmez", etiket: "Fark Etmez", gunler: [0, 1, 2, 3, 4, 5, 6] },
  { id: "haftaici", etiket: "Hafta İçi (Pzt–Cum)", gunler: [1, 2, 3, 4, 5] },
  { id: "haftasonu", etiket: "Hafta Sonu (Cmt–Paz)", gunler: [6, 0] },
];

const SAAT_TERCIHLERI = [
  { id: "farketmez", etiket: "Fark Etmez", min: 0, max: 24 },
  { id: "sabah", etiket: "Sabah (09:00 – 12:00)", min: 6, max: 12 },
  { id: "ogle", etiket: "Öğleden Sonra (12:00 – 17:00)", min: 12, max: 17 },
  { id: "aksam", etiket: "Akşam (17:00 – 21:00)", min: 17, max: 23 },
];

export default function ExpertMatcherModal({
  acik,
  kapat,
  uzmanlar = [],
  onProfilGor,
  onRandevuAl,
}) {
  const [konu, setKonu] = useState("kaygi");
  const [gunTercihi, setGunTercihi] = useState("farketmez");
  const [saatTercihi, setSaatTercihi] = useState("farketmez");
  const [sonucGoster, setSonucGoster] = useState(false);

  if (!acik) return null;

  const seciliKonu = KONU_SECENEKLERI.find((k) => k.id === konu) || KONU_SECENEKLERI[0];
  const seciliGun = GUN_TERCIHLERI.find((g) => g.id === gunTercihi) || GUN_TERCIHLERI[0];
  const seciliSaat = SAAT_TERCIHLERI.find((s) => s.id === saatTercihi) || SAAT_TERCIHLERI[0];

  const onerilenler = uzmanlar
    .map((u) => {
      let puan = 45;
      const nedenler = [];

      const metin = `${u.uzmanlik || ""} ${u.biyografi || ""}`.toLowerCase();
      const konuEslesme = seciliKonu.anahtarlar.some((k) => metin.includes(k));
      if (konuEslesme) {
        puan += 25;
        nedenler.push("Uzmanlık alanı uyumlu");
      }

      const uzmanGunleri =
        Array.isArray(u.calismaGunleri) && u.calismaGunleri.length > 0
          ? u.calismaGunleri
          : VARSAYILAN_CALISMA_GUNLERI;
      const gunUygun =
        seciliGun.id === "farketmez" ||
        uzmanGunleri.some((g) => seciliGun.gunler.includes(g));
      if (gunUygun) {
        puan += 12;
        if (seciliGun.id !== "farketmez") nedenler.push("Gün tercihinizle uyumlu");
      }

      const uzmanSaatleri =
        Array.isArray(u.musaitSaatler) && u.musaitSaatler.length > 0
          ? u.musaitSaatler
          : ["10:00", "11:00", "14:00", "15:00", "16:00"];
      const saatUygun =
        seciliSaat.id === "farketmez" ||
        uzmanSaatleri.some((s) => {
          const h = Number((s || "").split(":")[0]);
          return h >= seciliSaat.min && h < seciliSaat.max;
        });
      if (saatUygun) {
        puan += 10;
        if (seciliSaat.id !== "farketmez") nedenler.push("Saat dilimi müsait");
      }

      if (Number(u.ortalamaPuan) >= 4) {
        puan += 6;
        nedenler.push(`★ ${u.ortalamaPuan} yüksek puan`);
      } else if (Number(u.sinavPuani) >= 90) {
        puan += 4;
        nedenler.push(`Yeterlilik ${u.sinavPuani}/100`);
      }

      return {
        uzman: u,
        yuzde: Math.min(99, puan),
        nedenler: nedenler.length > 0 ? nedenler : ["Onaylı aktif uzman"],
      };
    })
    .sort((a, b) => b.yuzde - a.yuzde)
    .slice(0, 3);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(31, 23, 26, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1240,
        padding: "16px",
      }}
    >
      <div className="card" style={{ maxWidth: "580px", width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
          <div>
            <h3 className="section-title" style={{ margin: 0, color: "var(--primary)" }}>
              ✨ Akıllı Uzman Eşleştirme Sihirbazı
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
              3 kısa soruya yanıt verin, tercihlerinize en uygun onaylı uzmanları öne çıkaralım.
            </p>
          </div>
          <button type="button" onClick={kapat} className="btn btn-secondary btn-sm">
            Kapat
          </button>
        </div>

        {!sonucGoster ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card-soft">
              <div style={{ fontSize: "13.5px", fontWeight: 700, marginBottom: "8px" }}>
                1. Öncelikli olarak hangi konuda destek arıyorsunuz?
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {KONU_SECENEKLERI.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setKonu(k.id)}
                    className={konu === k.id ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  >
                    {k.etiket}
                  </button>
                ))}
              </div>
            </div>

            <div className="card-soft">
              <div style={{ fontSize: "13.5px", fontWeight: 700, marginBottom: "8px" }}>
                2. Hangi gün aralığı sizin için daha uygun?
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {GUN_TERCIHLERI.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGunTercihi(g.id)}
                    className={gunTercihi === g.id ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  >
                    {g.etiket}
                  </button>
                ))}
              </div>
            </div>

            <div className="card-soft">
              <div style={{ fontSize: "13.5px", fontWeight: 700, marginBottom: "8px" }}>
                3. Hangi saat diliminde görüşmek istersiniz?
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {SAAT_TERCIHLERI.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSaatTercihi(s.id)}
                    className={saatTercihi === s.id ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  >
                    {s.etiket}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button type="button" onClick={kapat} className="btn btn-secondary">
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => setSonucGoster(true)}
                className="btn btn-primary"
              >
                Bana Uygun Uzmanları Göster
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {onerilenler.length === 0 ? (
              <div className="card-soft" style={{ fontSize: "13.5px", color: "var(--text-muted)" }}>
                Şu an aktif uzman bulunamadı.
              </div>
            ) : (
              onerilenler.map(({ uzman, yuzde, nedenler }) => (
                <div
                  key={uzman.id}
                  className="card-soft"
                  style={{ display: "flex", flexDirection: "column", gap: "10px" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "15px" }}>{uzman.adSoyad}</div>
                      <div style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>{uzman.uzmanlik || "Uzman"}</div>
                    </div>
                    <span className="score-tag" style={{ background: "var(--bg-accent-soft)", color: "var(--primary)" }}>
                      %{yuzde} Uyum
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {nedenler.map((n) => (
                      <span
                        key={n}
                        style={{
                          fontSize: "11.5px",
                          padding: "3px 8px",
                          borderRadius: "999px",
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border)",
                          color: "var(--text-muted)",
                        }}
                      >
                        ✓ {n}
                      </span>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        kapat();
                        onProfilGor(uzman);
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      Profili Gör
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        kapat();
                        onRandevuAl(uzman);
                      }}
                      className="btn btn-primary btn-sm"
                    >
                      Randevu Al
                    </button>
                  </div>
                </div>
              ))
            )}

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px" }}>
              <button type="button" onClick={() => setSonucGoster(false)} className="btn btn-secondary btn-sm">
                ← Tercihleri Değiştir
              </button>
              <button type="button" onClick={kapat} className="btn btn-primary btn-sm">
                Tamam
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
