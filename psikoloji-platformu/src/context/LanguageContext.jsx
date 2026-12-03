import { createContext, useContext, useEffect, useState } from "react";

const LanguageContext = createContext();

export function useLanguage() {
  return useContext(LanguageContext);
}

const CEVIRILER = {
  tr: {
    brandSub: "Online Danışmanlık & Destek Platformu",
    brandSubLanding: "Online Psikolojik Danışmanlık & İyi Oluş Platformu",
    welcome: "Hoş geldin,",
    role_admin: "Yönetici",
    role_danisan: "Danışan",
    role_uzman: "Uzman",
    profile: "Profilim",
    logout: "Çıkış Yap",
    login: "Giriş Yap",
    getStarted: "Hemen Başla",
    installApp: "📲 Uygulamayı Kur",
    installShort: "📲 Kur",
    themeLight: "☀️ Açık",
    themeDark: "🌙 Koyu",
    themeLightFull: "☀️ Açık Tema",
    themeDarkFull: "🌙 Koyu Tema",
    loadingPage: "Sayfa yükleniyor...",
    heroBadge: "KVKK Uyumlu • Doğrulanmış Uzmanlar • 7/24 Ön-Destek",
    heroTitle: "Kendinizi iyi hissetme yolculuğunda güvenilir uzmanlarla buluşun.",
    heroDesc:
      "MeetPsychology; yeterlilik sınavından geçmiş uzmanlarla kayıt tutulmayan canlı görüntülü seansları, günlük duygu durumu takibini, nefes egzersizlerini ve psikoloji odaklı yapay zeka ön-desteğini tek çatı altında sunar.",
    ctaClient: "Danışan Olarak Başla",
    ctaExpert: "Psikolog / Uzman Başvurusu",
    howItWorks: "Nasıl Çalışır?",
    whyUs: "Neden MeetPsychology?",
    guidesTitle: "Psikoeğitim & Farkındalık Rehberleri",
    readGuide: "Rehberi Oku",
    close: "Kapat",
    footerCopy: "Görüşmeler KVKK gereği kayıt altına alınmaz.",
    footerEmergency: "Acil kriz durumlarında lütfen 112 Acil Çağrı Merkezi ile iletişime geçin.",
    backToLanding: "← Tanıtım Sayfası",
    authSubtitle: "Güvenli Psikolojik Danışmanlık & Destek",
    authLoginTitle: "Tekrar Hoş Geldin",
    authRegisterTitle: "Hesap Oluştur",
    authLoginDesc: "Randevularına, seans odana veya destek asistanına erişmek için giriş yap.",
    authRegisterDesc: "Danışan veya uzman olarak platforma katıl.",
    roleClientBtn: "Danışanım",
    roleExpertBtn: "Psikolog / Yardımcı",
    forgotPassword: "Şifremi Unuttum?",
    sending: "Gönderiliyor...",
    or: "veya",
    googleLogin: "Google ile Giriş Yap",
    googleRegister: "Google ile Kayıt Ol",
    noAccount: "Hesabın yok mu? Kayıt ol",
    hasAccount: "Zaten hesabın var mı? Giriş yap",
    crisisBtn: "Acil Destek",
    crisisTitle: "Acil Destek & Kriz Yardım Hatları",
    crisisDesc:
      "Yalnız değilsiniz. Şu an kendinizi güvende hissetmiyorsanız lütfen hemen profesyonel destek alın.",
    crisisCall: "Ara",
    crisisStepsTitle: "Şu An 30 Saniyelik Sakinleşme Adımları",
  },
  en: {
    brandSub: "Online Counseling & Support Platform",
    brandSubLanding: "Online Psychological Counseling & Wellbeing Platform",
    welcome: "Welcome,",
    role_admin: "Admin",
    role_danisan: "Client",
    role_uzman: "Specialist",
    profile: "My Profile",
    logout: "Sign Out",
    login: "Sign In",
    getStarted: "Get Started",
    installApp: "📲 Install App",
    installShort: "📲 Install",
    themeLight: "☀️ Light",
    themeDark: "🌙 Dark",
    themeLightFull: "☀️ Light Mode",
    themeDarkFull: "🌙 Dark Mode",
    loadingPage: "Loading page...",
    heroBadge: "Privacy-First • Verified Specialists • 24/7 AI Pre-Support",
    heroTitle: "Connect with verified psychology specialists on your wellbeing journey.",
    heroDesc:
      "MeetPsychology brings together unrecorded live video sessions with exam-verified specialists, daily mood tracking, guided breathing exercises, and a psychology-focused 24/7 AI assistant.",
    ctaClient: "Start as a Client",
    ctaExpert: "Apply as a Specialist",
    howItWorks: "How It Works",
    whyUs: "Why MeetPsychology?",
    guidesTitle: "Psychoeducation & Awareness Guides",
    readGuide: "Read Guide",
    close: "Close",
    footerCopy: "Video sessions are never recorded for your privacy.",
    footerEmergency: "In an emergency, please contact 112 / your local emergency services.",
    backToLanding: "← Home Page",
    authSubtitle: "Safe Psychological Counseling & Support",
    authLoginTitle: "Welcome Back",
    authRegisterTitle: "Create Account",
    authLoginDesc: "Sign in to access your appointments, live session room, or wellbeing tools.",
    authRegisterDesc: "Join the platform as a client or verified specialist.",
    roleClientBtn: "I'm a Client",
    roleExpertBtn: "Psychologist / Specialist",
    forgotPassword: "Forgot Password?",
    sending: "Sending...",
    or: "or",
    googleLogin: "Sign in with Google",
    googleRegister: "Sign up with Google",
    noAccount: "Don't have an account? Sign up",
    hasAccount: "Already have an account? Sign in",
    crisisBtn: "Crisis Help",
    crisisTitle: "Emergency Support & Crisis Helplines",
    crisisDesc:
      "You are not alone. If you feel unsafe right now, please reach out for immediate professional support.",
    crisisCall: "Call",
    crisisStepsTitle: "30-Second Grounding Steps",
  },
};

export function LanguageProvider({ children }) {
  const [dil, setDil] = useState(() => {
    try {
      return localStorage.getItem("meetpsychology_lang") || "tr";
    } catch {
      return "tr";
    }
  });

  useEffect(() => {
    document.documentElement.lang = dil;
    try {
      localStorage.setItem("meetpsychology_lang", dil);
    } catch {
      // Sessizce geç
    }
  }, [dil]);

  function dilDegistir() {
    setDil((prev) => (prev === "tr" ? "en" : "tr"));
  }

  function t(anahtar) {
    return CEVIRILER[dil]?.[anahtar] || CEVIRILER.tr[anahtar] || anahtar;
  }

  return (
    <LanguageContext.Provider value={{ dil, dilDegistir, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
