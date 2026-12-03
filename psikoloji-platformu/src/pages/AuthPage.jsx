import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import KvkkModal from "../components/KvkkModal";

export default function AuthPage({
  baslangicLogin = true,
  baslangicRolu = "danisan",
  onGeriDon,
  tema,
  temaDegistir,
}) {
  const { login, register, loginWithGoogle, resetPassword } = useAuth();
  const { dil, dilDegistir, t } = useLanguage();
  const [isLogin, setIsLogin] = useState(baslangicLogin);
  const [role, setRole] = useState(baslangicRolu);
  const [adSoyad, setAdSoyad] = useState("");
  const [uzmanlik, setUzmanlik] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kvkkOnay, setKvkkOnay] = useState(false);
  const [acikRizaOnay, setAcikRizaOnay] = useState(false);
  const [modalAcik, setModalAcik] = useState(false);
  const [bilgi, setBilgi] = useState("");
  const [hata, setHata] = useState("");
  const [sifreGonderiliyor, setSifreGonderiliyor] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setHata("");
    setBilgi("");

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

  async function handleSifreSifirla() {
    setHata("");
    setBilgi("");
    const temizEmail = email.trim();
    if (!temizEmail) {
      setHata("Şifre sıfırlama bağlantısı almak için önce e-posta adresinizi yazın.");
      return;
    }
    setSifreGonderiliyor(true);
    try {
      await resetPassword(temizEmail);
      setBilgi(`Şifre sıfırlama bağlantısı ${temizEmail} adresine gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.`);
    } catch (err) {
      setHata("Şifre sıfırlama e-postası gönderilemedi: " + err.message);
    } finally {
      setSifreGonderiliyor(false);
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
    <div className="auth-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "8px" }}>
        {onGeriDon ? (
          <button
            type="button"
            onClick={onGeriDon}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-muted)",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
              padding: 0,
            }}
          >
            {t("backToLanding")}
          </button>
        ) : (
          <span />
        )}
        <div style={{ display: "flex", gap: "6px" }}>
          <button type="button" onClick={dilDegistir} className="btn btn-secondary btn-sm">
            🌐 {dil === "tr" ? "EN" : "TR"}
          </button>
          {temaDegistir && (
            <button type="button" onClick={temaDegistir} className="btn btn-secondary btn-sm">
              {tema === "dark" ? t("themeLight") : t("themeDark")}
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "18px" }}>
        <div className="brand-mark">MP</div>
        <div>
          <div className="brand-title">MeetPsychology</div>
          <div className="brand-sub">{t("authSubtitle")}</div>
        </div>
      </div>

      <h2 style={{ margin: "0 0 6px", fontSize: "21px", fontWeight: 800 }}>
        {isLogin ? t("authLoginTitle") : t("authRegisterTitle")}
      </h2>
      <p style={{ margin: "0 0 18px", fontSize: "13.5px", color: "var(--text-muted)" }}>
        {isLogin ? t("authLoginDesc") : t("authRegisterDesc")}
      </p>

      {bilgi && <div className="alert-success">{bilgi}</div>}
      {hata && <div className="alert-error">{hata}</div>}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {!isLogin && (
          <>
            <div className="role-switch">
              <button
                type="button"
                className={role === "danisan" ? "active" : ""}
                onClick={() => setRole("danisan")}
              >
                Danışanım
              </button>
              <button
                type="button"
                className={role === "uzman" ? "active" : ""}
                onClick={() => setRole("uzman")}
              >
                Psikolog / Yardımcı
              </button>
            </div>

            <input
              type="text"
              className="input-field"
              placeholder="Ad Soyad"
              value={adSoyad}
              onChange={(e) => setAdSoyad(e.target.value)}
              required
            />

            {role === "uzman" && (
              <input
                type="text"
                className="input-field"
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
          className="input-field"
          placeholder="E-posta"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          className="input-field"
          placeholder="Şifre (en az 6 karakter)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {isLogin && (
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "-4px" }}>
            <button
              type="button"
              onClick={handleSifreSifirla}
              disabled={sifreGonderiliyor}
              style={{
                background: "none",
                border: "none",
                color: "var(--primary)",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: "pointer",
                padding: 0,
              }}
            >
              {sifreGonderiliyor ? "Gönderiliyor..." : "Şifremi Unuttum?"}
            </button>
          </div>
        )}

        {!isLogin && (
          <div style={{ fontSize: "12.5px", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "8px", marginTop: "2px" }}>
            <label style={{ display: "flex", gap: "8px", alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={kvkkOnay}
                onChange={(e) => setKvkkOnay(e.target.checked)}
                style={{ marginTop: "2px" }}
              />
              <span>
                <button
                  type="button"
                  onClick={() => setModalAcik(true)}
                  style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, padding: 0, textDecoration: "underline", cursor: "pointer" }}
                >
                  KVKK Aydınlatma Metni ve Acil Durum Uyarısını
                </button>{" "}
                okudum, anladım.
              </span>
            </label>

            <label style={{ display: "flex", gap: "8px", alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={acikRizaOnay}
                onChange={(e) => setAcikRizaOnay(e.target.checked)}
                style={{ marginTop: "2px" }}
              />
              <span>
                Online danışmanlık kapsamında özel nitelikli kişisel verilerimin (sağlık verisi) işlenmesine açık rıza veriyorum.
              </span>
            </label>
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ padding: "12px", marginTop: "4px" }}>
          {isLogin ? "Giriş Yap" : role === "uzman" ? "Kayıt Ol ve Sınava Geç" : "Kayıt Ol"}
        </button>
      </form>

      <div style={{ margin: "16px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "12px" }}>
        veya
      </div>

      <button
        type="button"
        onClick={handleGoogleAuth}
        className="btn btn-secondary"
        style={{ width: "100%", padding: "11px" }}
      >
        {isLogin ? "Google ile Giriş Yap" : "Google ile Kayıt Ol"}
      </button>

      <div style={{ marginTop: "18px", textAlign: "center" }}>
        <button
          onClick={() => setIsLogin(!isLogin)}
          style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
        >
          {isLogin ? "Hesabın yok mu? Kayıt ol" : "Zaten hesabın var mı? Giriş yap"}
        </button>
      </div>

      <KvkkModal acik={modalAcik} kapat={() => setModalAcik(false)} />
    </div>
  );
}
