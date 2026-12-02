import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthPage from "./pages/AuthPage";
import MediaPermissionCheck from "./components/MediaPermissionCheck";

function AnaYonlendirici() {
  const { user, userData, logout } = useAuth();

  if (!user || !userData) return <AuthPage />;

  return (
    <div style={{ padding: "24px", fontFamily: "sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #eee", paddingBottom: "12px", marginBottom: "24px" }}>
        <span>
          Hoş geldin, <strong>{userData.adSoyad}</strong> ({userData.role})
        </span>
        <button onClick={logout} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Çıkış Yap
        </button>
      </header>

      {userData.role === "admin" && <h3>Admin Paneli (Uzman sınav sonuçları ve onayları)</h3>}

      {userData.role === "danisan" && (
        <div>
          <h3>Danışan Paneli</h3>
          <p>Onaylı uzmanlar ve randevular Faz 3'te buraya eklenecek.</p>
          <MediaPermissionCheck />
        </div>
      )}

      {userData.role === "uzman" && userData.status === "sinav_bekliyor" && (
        <div>
          <h3>Yeterlilik Sınavı Aşaması</h3>
          <p>Danışan kabul edebilmek için yeterlilik sınavını tamamlamanız gerekiyor (Faz 2).</p>
          <MediaPermissionCheck />
        </div>
      )}

      {userData.role === "uzman" && userData.status === "onay_bekliyor" && (
        <h3>Sınavınız tamamlandı. Yönetici onayı bekleniyor.</h3>
      )}

      {userData.role === "uzman" && userData.status === "aktif" && (
        <div>
          <h3>Uzman Paneli</h3>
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
