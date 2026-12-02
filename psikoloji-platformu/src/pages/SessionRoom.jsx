import { useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  getDocs,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";

const servers = {
  iceServers: [
    { urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
  ],
  iceCandidatePoolSize: 10,
};

export default function SessionRoom({ randevu, kapat }) {
  const { user, userData } = useAuth();
  const isUzman = userData.role === "uzman";

  // Video & WebRTC Refs
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const unsubRef = useRef([]);

  const [cagriDurumu, setCagriDurumu] = useState("hazir"); // hazir | baglaniyor | bagli
  const [kameraAcik, setKameraAcik] = useState(true);
  const [mikrofonAcik, setMikrofonAcik] = useState(true);
  const [hata, setHata] = useState("");

  // Mesajlaşma State
  const [mesajlar, setMesajlar] = useState([]);
  const [yeniMesaj, setYeniMesaj] = useState("");
  const mesajSonuRef = useRef(null);

  // Canlı Mesajları Dinle
  useEffect(() => {
    const q = query(
      collection(db, "appointments", randevu.id, "messages"),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setMesajlar(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setTimeout(() => mesajSonuRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    });
    return () => unsub();
  }, [randevu.id]);

  // Sayfadan çıkarken temizlik
  useEffect(() => {
    return () => {
      cagriyiTemizle();
    };
  }, []);

  async function mesajGonder(e) {
    e.preventDefault();
    if (!yeniMesaj.trim()) return;
    const metin = yeniMesaj.trim();
    setYeniMesaj("");
    try {
      await addDoc(collection(db, "appointments", randevu.id, "messages"), {
        senderId: user.uid,
        senderName: userData.adSoyad,
        senderRole: userData.role,
        text: metin,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setHata("Mesaj gönderilemedi: " + err.message);
    }
  }

  async function medyaHazirla() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    const pc = new RTCPeerConnection(servers);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    const remoteStream = new MediaStream();
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }

    pc.ontrack = (event) => {
      event.streams[0].getTracks().forEach((track) => {
        remoteStream.addTrack(track);
      });
      setCagriDurumu("bagli");
    };

    return pc;
  }

  // Uzman: Odayı Başlatır (Offer oluşturur)
  async function seansiBaslat() {
    setHata("");
    setCagriDurumu("baglaniyor");
    try {
      const pc = await medyaHazirla();
      const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
      const offerCandidates = collection(callDoc, "offerCandidates");
      const answerCandidates = collection(callDoc, "answerCandidates");

      // Eski adayları temizle
      const eskiOffer = await getDocs(offerCandidates);
      eskiOffer.forEach((d) => deleteDoc(d.ref));
      const eskiAnswer = await getDocs(answerCandidates);
      eskiAnswer.forEach((d) => deleteDoc(d.ref));

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          addDoc(offerCandidates, event.candidate.toJSON());
        }
      };

      const offerDescription = await pc.createOffer();
      await pc.setLocalDescription(offerDescription);

      await setDoc(callDoc, {
        offer: { sdp: offerDescription.sdp, type: offerDescription.type },
        updatedAt: new Date().toISOString(),
      });

      const unsubCall = onSnapshot(callDoc, (snapshot) => {
        const data = snapshot.data();
        if (!pc.currentRemoteDescription && data?.answer) {
          const answerDescription = new RTCSessionDescription(data.answer);
          pc.setRemoteDescription(answerDescription);
        }
      });

      const unsubAns = onSnapshot(answerCandidates, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const candidate = new RTCIceCandidate(change.doc.data());
            pc.addIceCandidate(candidate);
          }
        });
      });

      unsubRef.current.push(unsubCall, unsubAns);
    } catch (err) {
      setHata("Seans başlatılamadı: " + err.message);
      setCagriDurumu("hazir");
    }
  }

  // Danışan: Başlatılmış Odaya Katılır (Answer oluşturur)
  async function seansaKatil() {
    setHata("");
    setCagriDurumu("baglaniyor");
    try {
      const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
      const callSnap = await getDoc(callDoc);

      if (!callSnap.exists() || !callSnap.data().offer) {
        setHata("Uzman henüz görüntülü seansı başlatmadı. Lütfen birkaç saniye sonra tekrar deneyin.");
        setCagriDurumu("hazir");
        return;
      }

      const pc = await medyaHazirla();
      const offerCandidates = collection(callDoc, "offerCandidates");
      const answerCandidates = collection(callDoc, "answerCandidates");

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          addDoc(answerCandidates, event.candidate.toJSON());
        }
      };

      const offerDescription = callSnap.data().offer;
      await pc.setRemoteDescription(new RTCSessionDescription(offerDescription));

      const answerDescription = await pc.createAnswer();
      await pc.setLocalDescription(answerDescription);

      await updateDoc(callDoc, {
        answer: { type: answerDescription.type, sdp: answerDescription.sdp },
      });

      const unsubOff = onSnapshot(offerCandidates, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const candidate = new RTCIceCandidate(change.doc.data());
            pc.addIceCandidate(candidate);
          }
        });
      });

      unsubRef.current.push(unsubOff);
    } catch (err) {
      setHata("Seansa katılınamadı: " + err.message);
      setCagriDurumu("hazir");
    }
  }

  function cagriyiTemizle() {
    unsubRef.current.forEach((u) => u && u());
    unsubRef.current = [];
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setCagriDurumu("hazir");
    setKameraAcik(true);
    setMikrofonAcik(true);
  }

  function kameraDegistir() {
    if (!localStreamRef.current) return;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !kameraAcik;
    });
    setKameraAcik(!kameraAcik);
  }

  function mikrofonDegistir() {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !mikrofonAcik;
    });
    setMikrofonAcik(!mikrofonAcik);
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <h3 style={{ margin: 0 }}>
            Canlı Seans Odası — {isUzman ? randevu.danisanAdi : randevu.uzmanAdi}
          </h3>
          <span style={{ fontSize: "13px", color: "#555" }}>
            Randevu: {randevu.tarih} — {randevu.saat} | Görüşmeler KVKK gereği kayıt altına alınmaz.
          </span>
        </div>
        <button
          onClick={() => {
            cagriyiTemizle();
            kapat();
          }}
          style={{ padding: "8px 14px", cursor: "pointer" }}
        >
          Panele Dön
        </button>
      </div>

      {hata && <p style={{ color: "crimson", fontSize: "14px" }}>{hata}</p>}

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px", alignItems: "start" }}>
        {/* SOL: GÖRÜNTÜLÜ GÖRÜŞME */}
        <div style={{ border: "1px solid #ddd", borderRadius: "8px", padding: "16px", background: "#111", color: "#fff" }}>
          <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#000", borderRadius: "6px", overflow: "hidden" }}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            {cagriDurumu !== "bagli" && (
              <div style={{
                position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(0,0,0,0.5)", fontSize: "15px", textAlign: "center", padding: "16px"
              }}>
                {cagriDurumu === "hazir"
                  ? isUzman
                    ? "Görüntülü görüşmeyi başlatmak için aşağıdaki 'Seansı Başlat' butonuna basın."
                    : "Uzman seansı başlattığında 'Seansa Katıl' butonuna basın."
                  : "Karşı tarafın bağlanması bekleniyor..."}
              </div>
            )}

            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={{
                position: "absolute", bottom: "12px", right: "12px", width: "160px", height: "100px",
                objectFit: "cover", borderRadius: "6px", border: "2px solid #fff", background: "#222"
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "14px", flexWrap: "wrap" }}>
            {cagriDurumu === "hazir" ? (
              isUzman ? (
                <button
                  onClick={seansiBaslat}
                  style={{ padding: "10px 18px", cursor: "pointer", background: "#2e7d32", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}
                >
                  Seansı Başlat (Odayı Aç)
                </button>
              ) : (
                <button
                  onClick={seansaKatil}
                  style={{ padding: "10px 18px", cursor: "pointer", background: "#1565c0", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}
                >
                  Seansa Katıl
                </button>
              )
            ) : (
              <>
                <button onClick={mikrofonDegistir} style={{ padding: "10px 14px", cursor: "pointer", borderRadius: "6px", border: "none" }}>
                  {mikrofonAcik ? "Mikrofonu Kapat" : "Mikrofonu Aç"}
                </button>
                <button onClick={kameraDegistir} style={{ padding: "10px 14px", cursor: "pointer", borderRadius: "6px", border: "none" }}>
                  {kameraAcik ? "Kamerayı Kapat" : "Kamerayı Aç"}
                </button>
                <button
                  onClick={cagriyiTemizle}
                  style={{ padding: "10px 16px", cursor: "pointer", background: "#c62828", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}
                >
                  Görüşmeyi Bitir
                </button>
              </>
            )}
          </div>
        </div>

        {/* SAĞ: CANLI MESAJLAŞMA */}
        <div style={{ border: "1px solid #ddd", borderRadius: "8px", display: "flex", flexDirection: "column", height: "460px", background: "#fff" }}>
          <div style={{ padding: "12px 14px", borderBottom: "1px solid #eee", fontWeight: "bold", fontSize: "14px" }}>
            Seans İçi Mesajlaşma
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
            {mesajlar.length === 0 ? (
              <p style={{ fontSize: "13px", color: "#888", textAlign: "center", marginTop: "20px" }}>
                Henüz mesaj yok.
              </p>
            ) : (
              mesajlar.map((m) => {
                const benim = m.senderId === user.uid;
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: benim ? "flex-end" : "flex-start",
                      background: benim ? "#e3f2fd" : "#f1f1f1",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      maxWidth: "85%",
                      fontSize: "13px",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#666", marginBottom: "2px", fontWeight: "bold" }}>
                      {m.senderName}
                    </div>
                    <div>{m.text}</div>
                  </div>
                );
              })
            )}
            <div ref={mesajSonuRef} />
          </div>

          <form onSubmit={mesajGonder} style={{ display: "flex", borderTop: "1px solid #eee", padding: "8px", gap: "6px" }}>
            <input
              type="text"
              placeholder="Mesaj yazın..."
              value={yeniMesaj}
              onChange={(e) => setYeniMesaj(e.target.value)}
              style={{ flex: 1, padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
            />
            <button type="submit" style={{ padding: "8px 14px", cursor: "pointer", fontWeight: "bold" }}>
              Gönder
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
