# MeetPsychology — Online Psikolojik Danışmanlık & İyi Oluş Platformu

**MeetPsychology**, yeterlilik sınavından geçmiş onaylı psikolog/danışmanlar ile danışanları KVKK uyumlu ve güvenli bir çevrimiçi ortamda buluşturan, WebRTC tabanlı canlı görüntülü görüşme, günlük duygu durumu takibi, rehberli nefes egzersizleri ve yalnızca psikoloji odaklı 7/24 yapay zeka ön-destek asistanı sunan modern bir web uygulamasıdır (PWA).

---

## Öne Çıkan Özellikler

### Danışan Deneyimi
- **Akıllı Uzman Eşleştirme Sihirbazı:** 3 kısa soruyla öncelikli konu, gün ve saat dilimine en uygun onaylı uzmanları yüzdelik uyum skoruyla önerir.
- **Uzman Keşfi, Profil & Yorumlar:** Uzmanlık alanına göre arama/filtreleme, favori uzman listesi, biyografi, çalışma günleri ve önceki danışan değerlendirmeleri.
- **Esnek Randevu Yönetimi:** Uzmanın açık gün ve saat slotlarından çakışmasız randevu alma, tarih/saat değiştirme (erteleme), iptal etme ve tek tıkla **Google Takvim'e Ekle**.
- **Yaklaşan Seans Geri Sayımı & Hatırlatıcı:** Onaylı en yakın randevu için canlı geri sayım kartı ve tarayıcı bildirim hatırlatıcısı.
- **Seans Öncesi Hazırlık & Hızlı Mesajlaşma:** Seans öncesi anamnez/hazırlık formu doldurma ve onaylı randevu üzerinden ön mesajlaşma.
- **İyi Oluş & Farkındalık Araçları:**
  - Günlük **Duygu Durumu Takibi (Mood Tracker)** + son 14 kayıtlık **SVG Trend Grafiği** (uzmanla paylaşım izni kontrolüyle).
  - Animasyonlu **4-7-8** ve **Kutu Nefesi (4-4-4-4)** egzersiz aracı.
  - Farkındalık amaçlı **Kısa Stres & İyi Oluş Öz-Değerlendirme Ölçeği**.
  - Veritabanı seviyesinde yalnızca danışana açık **Özel Düşünce Günlüğü (Journaling)**.
  - **Psikoeğitim & Uzman Rehber Yazıları** kütüphanesi.
- **7/24 Psikoloji Odaklı Yapay Zeka Ön-Destek Asistanı:** Kapsam dışı soruları kibarca reddeden, kriz kelimelerinde 112 yönlendirmesi yapan ve sohbet geçmişini kullanıcıya özel saklayan Gemini destekli asistan.
- **PDF / Yazdırılabilir Seans Özeti & KVKK Veri İndirme:** Uzmanın paylaştığı seans özetini PDF olarak yazdırma ve hesap verilerini tek tıkla JSON olarak dışa aktarma.

### Uzman İş Akışı
- **Süreli Yeterlilik Sınavı:** 20 soruluk, 15 dakikalık etik/KVKK/klinik sınav (85+ puan alan adaylar otomatik onaylanır).
- **Takvim & Slot Yönetimi:** Haftalık çalışma günleri (`Pzt–Paz`) ve günlük randevu saat dilimleri (özel saat ekleme dahil).
- **Özet İstatistik Kartları & Canlı Bildirimler:** Onay bekleyen talepler, onaylı seanslar, tekil danışan sayısı, memnuniyet puanı ve yeni talep/iptal/erteleme için anlık *Toast* + hafif ses uyarısı.
- **Danışan Kartı & İki Katmanlı Not Sistemi:**
  - **Özel Klinik Not Defteri (`privateExpertNotes`):** Veritabanı kurallarıyla danışana tamamen kapalı kalıcı uzman notları.
  - **Seans Özeti & Haftalık Öneriler:** Danışanın kendi panelinden okuyup PDF alabildiği seans sonrası öneriler.
- **Psikoeğitim İçerik Yayını:** Onaylı uzmanların platformda kısa bilgilendirici rehber yazıları paylaşabilmesi.

### Canlı Seans Odası (WebRTC)
- Kayıt altına alınmayan uçtan uca canlı görüntülü ve sesli görüşme.
- 50 dakikalık canlı seans kronometresi (son 5 dakikada sessiz görsel uyarı).
- Canlı kamera/mikrofon cihaz seçimi ve tek tıkla **Bağlantıyı Yenile**.
- Seans içi anlık mesajlaşma ve görüşme sonu danışan puanlama akışı.

### Yönetim, Güvenlik & Erişilebilirlik
- **Gelişmiş Admin Paneli:** Toplam danışan, aktif uzman, randevu kırılımı ve platform memnuniyeti istatistikleri, uzman başvuru ve randevu yönetimi.
- **Firestore Güvenlik Kuralları (`firestore.rules`):** Rol ve sahiplik temelli koleksiyon koruması (`privateExpertNotes`, `moodLogs`, `aiChats`, `appointments`).
- **Arayüz & Erişilebilirlik:** Tanıtım sayfası (*Landing Page*), Açık/Koyu tema (*Dark Mode*), **TR / EN dil geçişi**, yazı boyutu büyütme (`A+ / A-`), sabit **Acil Destek** kriz yardım penceresi, **PWA** kurulum desteği ve `React.lazy` paket bölme.
- **Üretim Altyapısı:** Vercel Serverless e-posta bildirimi (`api/send-email.js` — Resend API) ve kurumsal/mobil ağlar için yapılandırılabilir **WebRTC TURN Relay** desteği.

---

## Teknoloji Yığını

- **Frontend:** React 19, Vite 8 (Rolldown code splitting), CSS Custom Properties
- **Backend & Veritabanı:** Firebase Authentication (E-posta/Şifre + Google + Şifre Sıfırlama), Cloud Firestore
- **Gerçek Zamanlı İletişim:** WebRTC (STUN + Firestore signaling)
- **Yapay Zeka:** Google Gemini API (`gemini-3.5-flash-lite`)
- **Yayın & PWA:** Vercel, Web App Manifest, Service Worker

---

## Yerel Kurulum

```bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Proje kökünde .env.local dosyası oluşturun (veya Vercel Environment Variables kısmına ekleyin)
# Zorunlu (AI Asistan için):
#   VITE_GEMINI_API_KEY=your_gemini_api_key
# Opsiyonel (Otomatik E-posta Bildirimleri — Resend):
#   RESEND_API_KEY=re_xxxxxxxxx
#   RESEND_FROM="MeetPsychology <onboarding@resend.dev>"
# Opsiyonel (WebRTC TURN Relay Sunucusu — sıkı ağlar için):
#   VITE_TURN_URL=turn:global.relay.metered.ca:80,turns:global.relay.metered.ca:443
#   VITE_TURN_USERNAME=your_turn_username
#   VITE_TURN_CREDENTIAL=your_turn_password

# 3. Geliştirme sunucusunu başlatın
npm run dev

# 4. Üretim derlemesi alın
npm run build
```

### Firestore Güvenlik Kuralları
Proje kökündeki `firestore.rules` dosyasını **Firebase Console → Firestore Database → Rules** sekmesine yapıştırıp **Publish** ederek veritabanı güvenliğini aktif edebilirsiniz.
