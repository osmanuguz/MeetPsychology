import { lazy, Suspense, useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import CrisisSupportButton from "./components/CrisisSupportButton";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ExamPage = lazy(() => import("./pages/ExamPage"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const ClientDashboard = lazy(() => import("./pages/ClientDashboard"));
const ExpertDashboard = lazy(() => import("./pages/ExpertDashboard"));
const ProfileModal = lazy(() => import("./components/ProfileModal"));

const rolEtiketi = {
  admin: "Yönetici",
  danisan: "Danışan",
  uzman: "Uzman",
};

function YukleniyorKart() {
  const { t } = useLanguage();
  return (
    <div className="app-shell" style={{ textAlign: "center", paddingTop: "64px" }}>
      <div className="card" style={{ maxWidth: "360px", margin: "0 auto", color: "var(--text-muted)", fontSize: "14px" }}>
        {t("loadingPage")}
      </div>
    </div>
  );
}

function AnaYonlendirici() {
  const { user, userData, logout } = useAuth();
  const { dil, dilDegistir, t } = useLanguage();
  const [profilAcik, setProfilAcik] = useState(false);
  const [kurulumOlayi, setKurulumOlayi] = useState(null);
  const [authGorunumu, setAuthGorunumu] = useState({
    acik: false,
    isLogin: true,
    role: "danisan",
  });

  const [tema, setTema] = useState(() => {
    try {
      return localStorage.getItem("meetpsychology_theme") || "light";
    } catch {
      return "light";
    }
  });

  const [yaziBoyutu, setYaziBoyutu] = useState(() => {
    try {
      return localStorage.getItem("meetpsychology_font_size") || "normal";
    } catch {
      return "normal";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", tema);
    try {
      localStorage.setItem("meetpsychology_theme", tema);
    } catch {
      // Sessizce geç
    }
  }, [tema]);

  useEffect(() => {
    document.documentElement.setAttribute("data-font", yaziBoyutu);
    try {
      localStorage.setItem("meetpsychology_font_size", yaziBoyutu);
    } catch {
      // Sessizce geç
    }
  }, [yaziBoyutu]);

  useEffect(() => {
    function handleBeforeInstall(e) {
      e.preventDefault();
      setKurulumOlayi(e);
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  async function pwaKur() {
    if (!kurulumOlayi) return;
    kurulumOlayi.prompt();
    try {
      await kurulumOlayi.userChoice;
    } catch {
      // Sessizce geç
    }
    setKurulumOlayi(null);
  }

  function temaDegistir() {
    setTema((prev) => (prev === "dark" ? "light" : "dark"));
  }

  function yaziBoyutuDegistir() {
    setYaziBoyutu((prev) => (prev === "large" ? "normal" : "large"));
  }

  if (!user || !userData) {
    return (
      <>
        <Suspense fallback={<YukleniyorKart />}>
          {!authGorunumu.acik ? (
            <LandingPage
              tema={tema}
              temaDegistir={temaDegistir}
              yaziBoyutu={yaziBoyutu}
              yaziBoyutuDegistir={yaziBoyutuDegistir}
              pwaKurulabilir={Boolean(kurulumOlayi)}
              pwaKur={pwaKur}
              onAuthAc={(isLogin = true, role = "danisan") =>
                setAuthGorunumu({ acik: true, isLogin, role })
              }
            />
          ) : (
            <AuthPage
              key={`${authGorunumu.isLogin}-${authGorunumu.role}`}
              baslangicLogin={authGorunumu.isLogin}
              baslangicRolu={authGorunumu.role}
              onGeriDon={() => setAuthGorunumu((prev) => ({ ...prev, acik: false }))}
              tema={tema}
              temaDegistir={temaDegistir}
            />
          )}
        </Suspense>
        <CrisisSupportButton />
      </>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark">MP</div>
          <div>
            <div className="brand-title">MeetPsychology</div>
            <div className="brand-sub">{t("brandSub")}</div>
          </div>
        </div>

        <div className="user-pill-row">
          <span className="user-greeting">
            {t("welcome")} <strong>{userData.adSoyad}</strong>
          </span>
          <span className="role-badge">{t(`role_${userData.role}`) || rolEtiketi[userData.role] || userData.role}</span>
          {kurulumOlayi && (
            <button type="button" onClick={pwaKur} className="btn btn-secondary btn-sm">
              {t("installShort")}
            </button>
          )}
          <button
            type="button"
            onClick={dilDegistir}
            title="Dil / Language"
            className="btn btn-secondary btn-sm"
          >
            🌐 {dil === "tr" ? "EN" : "TR"}
          </button>
          <button
            type="button"
            onClick={yaziBoyutuDegistir}
            title="Yazı boyutunu değiştir"
            className="btn btn-secondary btn-sm"
          >
            {yaziBoyutu === "large" ? "A-" : "A+"}
          </button>
          <button type="button" onClick={temaDegistir} className="btn btn-secondary btn-sm">
            {tema === "dark" ? t("themeLight") : t("themeDark")}
          </button>
          <button onClick={() => setProfilAcik(true)} className="btn btn-secondary btn-sm">
            {t("profile")}
          </button>
          <button onClick={logout} className="btn btn-secondary btn-sm">
            {t("logout")}
          </button>
        </div>
      </header>

      {profilAcik && (
        <Suspense fallback={null}>
          <ProfileModal
            key="acik"
            acik={profilAcik}
            kapat={() => setProfilAcik(false)}
          />
        </Suspense>
      )}

      <Suspense fallback={<YukleniyorKart />}>
        {userData.role === "admin" && <AdminPanel />}

        {userData.role === "danisan" && <ClientDashboard />}

        {userData.role === "uzman" && userData.status === "sinav_bekliyor" && <ExamPage />}

        {userData.role === "uzman" && userData.status === "onay_bekliyor" && (
          <div className="card" style={{ maxWidth: "560px", margin: "0 auto" }}>
            <h3 className="page-heading" style={{ fontSize: "20px" }}>Başvurunuz İnceleniyor</h3>
            <p className="page-subtitle" style={{ margin: 0 }}>
              Sınav puanınız: <strong>{userData.sinavPuani} / 100</strong>
            </p>
          </div>
        )}

        {userData.role === "uzman" && userData.status === "reddedildi" && (
          <div className="card" style={{ maxWidth: "560px", margin: "0 auto", borderColor: "#f3c6cd" }}>
            <h3 className="page-heading" style={{ fontSize: "20px", color: "var(--danger-text)" }}>
              Yeterlilik Barajı Geçilemedi
            </h3>
            <p style={{ fontSize: "14px", lineHeight: "1.6", color: "var(--text-muted)" }}>
              Sınav puanınız: <strong style={{ color: "var(--text-main)" }}>{userData.sinavPuani ?? 0} / 100</strong>. Platformda uzman olarak aktif
              olabilmek için en az <strong style={{ color: "var(--text-main)" }}>85 / 100</strong> puan almanız gerekmektedir.
            </p>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: 0 }}>
              Tekrar sınav hakkı için platform yöneticisiyle iletişime geçebilirsiniz.
            </p>
          </div>
        )}

        {userData.role === "uzman" && userData.status === "aktif" && <ExpertDashboard />}
      </Suspense>

      <CrisisSupportButton />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ToastProvider>
          <AnaYonlendirici />
        </ToastProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
