import { useEffect, useRef, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";

export default function AppointmentQuickChat({ randevu, kapat }) {
  const { user, userData } = useAuth();
  const isUzman = userData?.role === "uzman";
  const karsiTaraf = isUzman ? randevu?.danisanAdi : randevu?.uzmanAdi;

  const [mesajlar, setMesajlar] = useState([]);
  const [yeniMesaj, setYeniMesaj] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState("");
  const sonRef = useRef(null);

  useEffect(() => {
    if (!randevu?.id) return;
    const q = query(
      collection(db, "appointments", randevu.id, "messages"),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMesajlar(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setTimeout(() => sonRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      },
      (err) => {
        setHata("Mesajlar yüklenemedi: " + err.message);
      }
    );
    return () => unsub();
  }, [randevu?.id]);

  async function gonder(e) {
    e.preventDefault();
    if (!yeniMesaj.trim() || gonderiliyor || !randevu?.id) return;
    const metin = yeniMesaj.trim();
    setYeniMesaj("");
    setGonderiliyor(true);
    setHata("");
    try {
      await addDoc(collection(db, "appointments", randevu.id, "messages"), {
        senderId: user.uid,
        senderName: userData.adSoyad,
        senderRole: userData.role,
        text: metin,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setHata("Mesaj gönderilemedi: " + err.message);
    } finally {
      setGonderiliyor(false);
    }
  }

  if (!randevu) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(31, 23, 26, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1220,
        padding: "16px",
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: "480px",
          width: "100%",
          padding: 0,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          height: "470px",
        }}
      >
        <div
          style={{
            padding: "14px 16px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: "14.5px", color: "var(--primary)" }}>
              Randevu Mesajları — {karsiTaraf}
            </div>
            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              {randevu.tarih} — {randevu.saat} • Seans odasıyla senkronize
            </div>
          </div>
          <button type="button" onClick={kapat} className="btn btn-secondary btn-sm">
            Kapat
          </button>
        </div>

        {hata && (
          <div className="alert-error" style={{ margin: "10px 12px 0" }}>
            {hata}
          </div>
        )}

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "14px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            background: "var(--bg-soft)",
          }}
        >
          {mesajlar.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--text-muted)", textAlign: "center", marginTop: "32px" }}>
              Seans öncesi kısa bir bilgilendirme mesajı bırakabilirsiniz (ör. bağlantı saati, kulaklık durumu vb.).
            </p>
          ) : (
            mesajlar.map((m) => {
              const benim = m.senderId === user.uid;
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: benim ? "flex-end" : "flex-start",
                    background: benim ? "var(--primary)" : "var(--bg-surface)",
                    color: benim ? "#fff" : "var(--text-main)",
                    border: benim ? "none" : "1px solid var(--border)",
                    padding: "9px 13px",
                    borderRadius: "12px",
                    maxWidth: "85%",
                    fontSize: "13px",
                  }}
                >
                  <div style={{ fontSize: "11px", opacity: 0.78, marginBottom: "2px", fontWeight: 700 }}>
                    {m.senderName}
                  </div>
                  <div>{m.text}</div>
                </div>
              );
            })
          )}
          <div ref={sonRef} />
        </div>

        <form
          onSubmit={gonder}
          style={{
            display: "flex",
            borderTop: "1px solid var(--border)",
            padding: "10px",
            gap: "8px",
            background: "var(--bg-surface)",
          }}
        >
          <input
            type="text"
            className="input-field"
            placeholder="Kısa mesaj yazın..."
            value={yeniMesaj}
            onChange={(e) => setYeniMesaj(e.target.value)}
          />
          <button type="submit" disabled={gonderiliyor} className="btn btn-primary">
            Gönder
          </button>
        </form>
      </div>
    </div>
  );
}
