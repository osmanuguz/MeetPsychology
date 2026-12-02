import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthPage from "./pages/AuthPage";
import ExamPage from "./pages/ExamPage";
import AdminPanel from "./pages/AdminPanel";
import ClientDashboard from "./pages/ClientDashboard";
import ExpertDashboard from "./pages/ExpertDashboard";

function AnaYonlendirici() {
  const { user, userData, logout } = useAuth();

  if (!user || !userData) return <AuthPage />;

  return (
    <div style={{ padding: "24px", fontFamily: "sans-serif", maxWidth: "1000px", margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #eee", paddingBottom: "12px", marginBottom: "24px" }}>
        <span>
          <strong>MeetPsychology</strong> — Hoş geldin, <strong>{userData.adSoyad}</strong> ({userData.role})
        </span>
        <button onClick={logout} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Çıkış Yap
        </button>
      </header>

      {userData.role === "admin" && <AdminPanel />}

      {userData.role === "danisan" && <ClientDashboard />}

      {userData.role === "uzman" && userData.status === "sinav_bekliyor" && (
        <ExamPage />
      )}

      {userData.role === "uzman" && userData.status === "onay_bekliyor" && (
        <div style={{ border: "1px solid #ddd", borderRadius: "8px", padding: "20px", maxWidth: "560px" }}>
          <h3>Başvurunuz İnceleniyor</h3>
          <p>Sınav puanınız: <strong>{userData.sinavPuani} / 100</strong></p>
        </div>
      )}

      {userData.role === "uzman" && userData.status === "reddedildi" && (
        <div style={{ border: "1px solid #f5c6cb", background: "#fff5f5", borderRadius: "8px", padding: "20px", maxWidth: "560px" }}>
          <h3 style={{ color: "crimson" }}>Yeterlilik Barajı Geçilemedi</h3>
          <p style={{ fontSize: "14px" }}>
            Sınav puanınız: <strong>{userData.sinavPuani ?? 0} / 100</strong>. Platformda uzman olarak aktif
            olabilmek için en az <strong>85 / 100</strong> puan almanız gerekmektedir.
          </p>
          <p style={{ fontSize: "13px", color: "#555" }}>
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
      <AnaYonlendirici />
    </AuthProvider>
  );
}
