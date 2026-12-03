import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import AuthPage from "./pages/AuthPage";
import ExamPage from "./pages/ExamPage";
import AdminPanel from "./pages/AdminPanel";
import ClientDashboard from "./pages/ClientDashboard";
import ExpertDashboard from "./pages/ExpertDashboard";
import ProfileModal from "./components/ProfileModal";

const rolEtiketi = {
  admin: "Yönetici",
  danisan: "Danışan",
  uzman: "Uzman",
};

function AnaYonlendirici() {
  const { user, userData, logout } = useAuth();
  const [profilAcik, setProfilAcik] = useState(false);

  if (!user || !userData) return <AuthPage />;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark">MP</div>
          <div>
            <div className="brand-title">MeetPsychology</div>
            <div className="brand-sub">Online Danışmanlık & Destek Platformu</div>
          </div>
        </div>

        <div className="user-pill-row">
          <span className="user-greeting">
            Hoş geldin, <strong>{userData.adSoyad}</strong>
          </span>
          <span className="role-badge">{rolEtiketi[userData.role] || userData.role}</span>
          <button onClick={() => setProfilAcik(true)} className="btn btn-secondary btn-sm">
            Profilim
          </button>
          <button onClick={logout} className="btn btn-secondary btn-sm">
            Çıkış Yap
          </button>
        </div>
      </header>

      <ProfileModal
        key={profilAcik ? "acik" : "kapali"}
        acik={profilAcik}
        kapat={() => setProfilAcik(false)}
      />

      {userData.role === "admin" && <AdminPanel />}

      {userData.role === "danisan" && <ClientDashboard />}

      {userData.role === "uzman" && userData.status === "sinav_bekliyor" && (
        <ExamPage />
      )}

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

      {userData.role === "uzman" && userData.status === "aktif" && (
        <ExpertDashboard />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AnaYonlendirici />
      </ToastProvider>
    </AuthProvider>
  );
}
