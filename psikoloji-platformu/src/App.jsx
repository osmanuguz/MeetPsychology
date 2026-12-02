import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthPage from "./pages/AuthPage";
import ExamPage from "./pages/ExamPage";
import AdminPanel from "./pages/AdminPanel";
import MediaPermissionCheck from "./components/MediaPermissionCheck";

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

      {userData.role === "danisan" && (
        <div>
          <h3>Danışan Paneli</h3>
          <p>Onaylı uzmanlar ve randevular Faz 3'te buraya eklenecek.</p>
          <MediaPermissionCheck />
        </div>
      )}

      {userData.role === "uzman" && userData.status === "sinav_bekliyor" && (
        <ExamPage />
      )}

      {userData.role === "uzman" && userData.status === "onay_bekliyor" && (
        <div style={{ border: "1px solid #ddd", borderRadius: "8px", padding: "20px", maxWidth: "560px" }}>
          <h3>Başvurunuz İnceleniyor</h3>
          <p>Yeterlilik sınavını tamamladınız. Sınav puanınız: <strong>{userData.sinavPuani} / 100</strong></p>
          <p style={{ fontSize: "14px", color: "#555" }}>
            Yönetici onayından sonra uzman paneliniz otomatik olarak açılacaktır.
          </p>
        </div>
      )}

      {userData.role === "uzman" && userData.status === "reddedildi" && (
        <div style={{ border: "1px solid #f5c6cb", background: "#fff5f5", borderRadius: "8px", padding: "20px", maxWidth: "560px" }}>
          <h3 style={{ color: "crimson" }}>Başvurunuz Onaylanmadı</h3>
          <p style={{ fontSize: "14px" }}>
            Uzmanlık başvurunuz şu an için onaylanmamıştır. Detaylı bilgi için platform yönetimiyle iletişime geçebilirsiniz.
          </p>
        </div>
      )}

      {userData.role === "uzman" && userData.status === "aktif" && (
        <div>
          <h3>Uzman Paneli (Onaylı)</h3>
          <p>Profiliniz aktif. Danışan randevuları ve seans odası Faz 3'te buraya eklenecek.</p>
          <MediaPermissionCheck />
        </div>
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
