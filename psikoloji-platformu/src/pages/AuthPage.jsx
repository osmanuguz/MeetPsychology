import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import KvkkModal from "../components/KvkkModal";

export default function AuthPage() {
  const { login, register, loginWithGoogle } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState("danisan");
  const [adSoyad, setAdSoyad] = useState("");
  const [uzmanlik, setUzmanlik] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kvkkOnay, setKvkkOnay] = useState(false);
  const [acikRizaOnay, setAcikRizaOnay] = useState(false);
  const [modalAcik, setModalAcik] = useState(false);
  const [hata, setHata] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setHata("");

    if (!isLogin && (!kvkkOnay || !acikRizaOnay)) {
      setHata("Devam etmek için KVKK Aydınlatma Metni ve Açık Rıza onaylarını işaretlemelisiniz.");
      return;
    }

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(email, password, adSoyad, role, uzmanlik);
      }
    } catch (err) {
      setHata("İşlem başarısız: " + err.message);
    }
  }

  async function handleGoogleAuth() {
    setHata("");

    if (!isLogin) {
      if (!kvkkOnay || !acikRizaOnay) {
        setHata("Google ile kayıt olmak için KVKK ve Açık Rıza onaylarını işaretlemelisiniz.");
        return;
      }
      if (role === "uzman" && !uzmanlik.trim()) {
        setHata("Psikolog / Yardımcı kaydı için Ünvan / Uzmanlık alanını doldurmalısınız.");
        return;
      }
    }

    try {
      await loginWithGoogle(role, uzmanlik);
    } catch (err) {
      setHata("Google ile giriş başarısız: " + err.message);
    }
  }

  return (
    <div style={{ maxWidth: "440px", margin: "40px auto", fontFamily: "sans-serif" }}>
      <h2>{isLogin ? "MeetPsychology — Giriş Yap" : "MeetPsychology — Hesap Oluştur"}</h2>

      {hata && <p style={{ color: "crimson", fontSize: "14px" }}>{hata}</p>}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {!isLogin && (
          <>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setRole("danisan")}
                style={{ flex: 1, padding: "10px", fontWeight: role === "danisan" ? "bold" : "normal" }}
              >
                Danışanım
              </button>
              <button
                type="button"
                onClick={() => setRole("uzman")}
                style={{ flex: 1, padding: "10px", fontWeight: role === "uzman" ? "bold" : "normal" }}
              >
                Psikolog / Yardımcı
              </button>
            </div>

            <input
              type="text"
              placeholder="Ad Soyad"
              value={adSoyad}
              onChange={(e) => setAdSoyad(e.target.value)}
              required
            />

            {role === "uzman" && (
              <input
                type="text"
                placeholder="Ünvan / Uzmanlık (Örn: Klinik Psikolog, PDR)"
                value={uzmanlik}
                onChange={(e) => setUzmanlik(e.target.value)}
                required
              />
            )}
          </>
        )}

        <input
          type="email"
          placeholder="E-posta"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Şifre (en az 6 karakter)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {!isLogin && (
          <div style={{ fontSize: "13px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <label style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
              <input
                type="checkbox"
                checked={kvkkOnay}
                onChange={(e) => setKvkkOnay(e.target.checked)}
              />
              <span>
                <button
                  type="button"
                  onClick={() => setModalAcik(true)}
                  style={{ background: "none", border: "none", color: "#0066cc", padding: 0, textDecoration: "underline", cursor: "pointer" }}
                >
                  KVKK Aydınlatma Metni ve Acil Durum Uyarısını
                </button>{" "}
                okudum, anladım.
              </span>
            </label>

            <label style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
              <input
                type="checkbox"
                checked={acikRizaOnay}
                onChange={(e) => setAcikRizaOnay(e.target.checked)}
              />
              <span>
                Online danışmanlık kapsamında özel nitelikli kişisel verilerimin (sağlık verisi) işlenmesine açık rıza veriyorum.
              </span>
            </label>
          </div>
        )}

        <button type="submit" style={{ padding: "12px", cursor: "pointer" }}>
          {isLogin ? "Giriş Yap" : role === "uzman" ? "Kayıt Ol ve Sınava Geç" : "Kayıt Ol"}
        </button>
      </form>

      <div style={{ margin: "16px 0", textAlign: "center", color: "#888", fontSize: "13px" }}>veya</div>

      <button
        type="button"
        onClick={handleGoogleAuth}
        style={{
          width: "100%",
          padding: "12px",
          cursor: "pointer",
          backgroundColor: "#fff",
          color: "#333",
          border: "1px solid #ccc",
          fontWeight: "bold",
        }}
      >
        {isLogin ? "Google ile Giriş Yap" : "Google ile Kayıt Ol"}
      </button>

      <button
        onClick={() => setIsLogin(!isLogin)}
        style={{ marginTop: "16px", background: "none", border: "none", color: "#0066cc", cursor: "pointer" }}
      >
        {isLogin ? "Hesabın yok mu? Kayıt ol" : "Zaten hesabın var mı? Giriş yap"}
      </button>

      <KvkkModal acik={modalAcik} kapat={() => setModalAcik(false)} />
    </div>
  );
}
