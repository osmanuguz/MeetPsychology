/**
 * Onaylanmış bir randevu için 50 dakikalık Google Takvim etkinlik bağlantısı üretir.
 * @param {object} randevu - { tarih: "YYYY-MM-DD", saat: "HH:MM", uzmanAdi, danisanAdi, uzmanlik }
 * @param {boolean} isUzman
 */
export function googleTakvimLinkiOlustur(randevu, isUzman = false) {
  if (!randevu?.tarih || !randevu?.saat) return "#";

  const [yil, ay, gun] = randevu.tarih.split("-").map(Number);
  const [saat, dakika] = randevu.saat.split(":").map(Number);
  if (!yil || !ay || !gun || Number.isNaN(saat) || Number.isNaN(dakika)) return "#";

  const baslangic = new Date(yil, ay - 1, gun, saat, dakika, 0);
  const bitis = new Date(baslangic.getTime() + 50 * 60 * 1000);

  const pad = (n) => String(n).padStart(2, "0");
  const formatUTC = (d) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(
      d.getUTCHours()
    )}${pad(d.getUTCMinutes())}00Z`;

  const baslik = isUzman
    ? `MeetPsychology Seansı — ${randevu.danisanAdi || "Danışan"}`
    : `MeetPsychology Seansı — ${randevu.uzmanAdi || "Uzman"}`;

  const aciklama = isUzman
    ? `Danışan: ${randevu.danisanAdi || "-"}\nNot: ${randevu.not || "-"}\nMeetPsychology Online Seans Odası (50 dk)`
    : `Uzman: ${randevu.uzmanAdi || "-"} (${randevu.uzmanlik || "Uzman"})\nMeetPsychology Online Seans Odası (50 dk)`;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: baslik,
    dates: `${formatUTC(baslangic)}/${formatUTC(bitis)}`,
    details: aciklama,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const HAFTA_GUNLERI = [
  { kod: 1, kisa: "Pzt", tam: "Pazartesi" },
  { kod: 2, kisa: "Sal", tam: "Salı" },
  { kod: 3, kisa: "Çar", tam: "Çarşamba" },
  { kod: 4, kisa: "Per", tam: "Perşembe" },
  { kod: 5, kisa: "Cum", tam: "Cuma" },
  { kod: 6, kisa: "Cmt", tam: "Cumartesi" },
  { kod: 0, kisa: "Paz", tam: "Pazar" },
];

export const VARSAYILAN_CALISMA_GUNLERI = [1, 2, 3, 4, 5];
