import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext();

export function useToast() {
  return useContext(ToastContext);
}

function hafifBildirimSesiCal() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const simdi = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, simdi); // D5
    osc.frequency.exponentialRampToValueAtTime(880, simdi + 0.12); // A5

    gain.gain.setValueAtTime(0.001, simdi);
    gain.gain.exponentialRampToValueAtTime(0.08, simdi + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, simdi + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(simdi);
    osc.stop(simdi + 0.3);
    setTimeout(() => ctx.close().catch(() => {}), 450);
  } catch {
    // Tarayıcı otomatik ses izni vermediyse sessizce geç
  }
}

const TIP_STILLERI = {
  success: {
    bg: "var(--success-bg)",
    color: "var(--success-text)",
    border: "#bfe4cc",
    baslik: "Bildirim",
  },
  danger: {
    bg: "var(--danger-bg)",
    color: "var(--danger-text)",
    border: "#f3c6cd",
    baslik: "Güncelleme",
  },
  info: {
    bg: "var(--bg-surface)",
    color: "var(--primary)",
    border: "var(--border-strong)",
    baslik: "Yeni Bildirim",
  },
};

export function ToastProvider({ children }) {
  const [bildirimler, setBildirimler] = useState([]);
  const sayacRef = useRef(0);

  const bildirimKapat = useCallback((id) => {
    setBildirimler((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const bildirimGoster = useCallback(
    (metin, { tip = "info", ses = true, sure = 5500 } = {}) => {
      const id = ++sayacRef.current;
      setBildirimler((prev) => [...prev, { id, metin, tip }]);
      if (ses) {
        hafifBildirimSesiCal();
      }
      if (sure > 0) {
        setTimeout(() => {
          setBildirimler((prev) => prev.filter((b) => b.id !== id));
        }, sure);
      }
    },
    []
  );

  return (
    <ToastContext.Provider value={{ bildirimGoster, bildirimKapat }}>
      {children}

      {bildirimler.length > 0 && (
        <div
          style={{
            position: "fixed",
            top: "18px",
            right: "18px",
            zIndex: 1400,
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            maxWidth: "360px",
            width: "calc(100vw - 36px)",
            pointerEvents: "none",
          }}
        >
          {bildirimler.map((b) => {
            const stil = TIP_STILLERI[b.tip] || TIP_STILLERI.info;
            return (
              <div
                key={b.id}
                role="status"
                style={{
                  pointerEvents: "auto",
                  background: stil.bg,
                  color: stil.color,
                  border: `1px solid ${stil.border}`,
                  borderRadius: "12px",
                  padding: "12px 14px",
                  boxShadow: "0 10px 26px rgba(31, 23, 26, 0.14)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "12px",
                  fontSize: "13.5px",
                  lineHeight: "1.45",
                }}
              >
                <div>
                  <div style={{ fontSize: "11.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "2px" }}>
                    {stil.baslik}
                  </div>
                  <div style={{ fontWeight: 600 }}>{b.metin}</div>
                </div>
                <button
                  type="button"
                  onClick={() => bildirimKapat(b.id)}
                  aria-label="Bildirimi kapat"
                  style={{
                    background: "none",
                    border: "none",
                    color: "inherit",
                    fontSize: "16px",
                    fontWeight: 700,
                    cursor: "pointer",
                    lineHeight: 1,
                    padding: "2px 4px",
                    opacity: 0.7,
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}
