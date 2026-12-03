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
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";

function iceSunuculariHazirla() {
  const iceServers = [
    { urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
  ];

  const turnUrlEnv = import.meta.env.VITE_TURN_URL;
  const turnUser = import.meta.env.VITE_TURN_USERNAME;
  const turnPass = import.meta.env.VITE_TURN_CREDENTIAL;

  if (turnUrlEnv) {
    const urls = turnUrlEnv
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      iceServers.push({
        urls,
        ...(turnUser ? { username: turnUser } : {}),
        ...(turnPass ? { credential: turnPass } : {}),
      });
    }
  }

  return {
    iceServers,
    iceCandidatePoolSize: 10,
  };
}

const servers = iceSunuculariHazirla();
const turnAktifMi = Boolean(import.meta.env.VITE_TURN_URL);

const SEANS_HEDEF_SANIYE = 50 * 60; // 50 dakika

export default function SessionRoom({ randevu, kapat, onSeansBitti }) {
  const { user, userData } = useAuth();
  const isUzman = userData.role === "uzman";

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const unsubRef = useRef([]);
  const yonlendirildiRef = useRef(false);
  const sonlandirmaBasladiRef = useRef(false);

  const [cagriDurumu, setCagriDurumu] = useState("hazir");
  const [iceDurumu, setIceDurumu] = useState("");
  const [gecenSaniye, setGecenSaniye] = useState(0);
  const [seansSonlandi, setSeansSonlandi] = useState(false);
  const [sonlandiranKisi, setSonlandiranKisi] = useState("");
  const [kalanSaniye, setKalanSaniye] = useState(3);
  const [kameraAcik, setKameraAcik] = useState(true);
  const [mikrofonAcik, setMikrofonAcik] = useState(true);
  const [kameralar, setKameralar] = useState([]);
  const [mikrofonlar, setMikrofonlar] = useState([]);
  const [seciliKameraId, setSeciliKameraId] = useState("");
  const [seciliMikrofonId, setSeciliMikrofonId] = useState("");
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");

  // Yalnızca uzmana özel, danışana kesinlikle yansımayan kalıcı not defteri
  const privateNoteDocId = `${randevu.uzmanId}_${randevu.danisanId}`;
  const [ozelNotDefteri, setOzelNotDefteri] = useState("");
  const [notKaydediliyor, setNotKaydediliyor] = useState(false);

  // Danışana görünür seans özeti / haftalık öneri
  const [uzmanOzeti, setUzmanOzeti] = useState(randevu.uzmanOzeti || "");
  const [ozetKaydediliyor, setOzetKaydediliyor] = useState(false);

  const [mesajlar, setMesajlar] = useState([]);
  const [yeniMesaj, setYeniMesaj] = useState("");
  const mesajSonuRef = useRef(null);

  function sureFormatla(toplamSaniye) {
    const dk = Math.floor(toplamSaniye / 60);
    const sn = toplamSaniye % 60;
    return `${String(dk).padStart(2, "0")}:${String(sn).padStart(2, "0")}`;
  }

  // Seans bağlandığında 50 dakikalık kronometreyi çalıştır
  useEffect(() => {
    if (cagriDurumu !== "bagli") return;
    const interval = setInterval(() => {
      setGecenSaniye((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [cagriDurumu]);

  function danisanAnaEkranaDon() {
    if (yonlendirildiRef.current) return;
    yonlendirildiRef.current = true;
    yerelMedyayiKapat();
    if (onSeansBitti) {
      onSeansBitti(randevu, sonlandiranKisi);
    }
    kapat();
  }

  function sonlandirmayiIsle(sonlandiranAdi = "") {
    if (sonlandirmaBasladiRef.current) return;
    sonlandirmaBasladiRef.current = true;
    yerelMedyayiKapat();
    setSeansSonlandi(true);
    setSonlandiranKisi(sonlandiranAdi);
    if (!isUzman) {
      setKalanSaniye(3);
    }
  }

  // Danışan için 3 saniyelik geri sayım ve otomatik ana ekrana dönüş
  useEffect(() => {
    if (isUzman || !seansSonlandi) return;

    if (kalanSaniye <= 0) {
      danisanAnaEkranaDon();
      return;
    }

    const timer = setTimeout(() => {
      setKalanSaniye((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isUzman, seansSonlandi, kalanSaniye]);

  // Canlı Mesajları Dinle (serverTimestamp ile sıralı)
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

  // Uzman için danışana yansımayan özel not defterini canlı dinle
  useEffect(() => {
    if (!isUzman) return;
    const noteRef = doc(db, "privateExpertNotes", privateNoteDocId);
    const unsubNote = onSnapshot(noteRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data.notMetni === "string") {
          setOzelNotDefteri(data.notMetni);
        }
      }
    });
    return () => unsubNote();
  }, [isUzman, privateNoteDocId]);

  // Karşı taraf görüşmeyi sonlandırdığında dinle
  useEffect(() => {
    let ilkYukleme = true;
    const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
    const unsubRoom = onSnapshot(callDoc, (snap) => {
      if (!snap.exists()) {
        ilkYukleme = false;
        return;
      }
      const data = snap.data();
      if (ilkYukleme) {
        ilkYukleme = false;
        return;
      }
      if (data.status === "ended") {
        sonlandirmayiIsle(data.endedByName || "Karşı taraf");
      } else if (data.status === "active") {
        sonlandirmaBasladiRef.current = false;
        setSeansSonlandi(false);
        setSonlandiranKisi("");
      }
    });
    return () => unsubRoom();
  }, [randevu.id]);

  useEffect(() => {
    async function cihazlariListele() {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        setKameralar(list.filter((d) => d.kind === "videoinput"));
        setMikrofonlar(list.filter((d) => d.kind === "audioinput"));
      } catch {
        // İzin öncesi cihaz listesi alınamazsa sessizce geç
      }
    }
    cihazlariListele();
    return () => {
      yerelMedyayiKapat();
    };
  }, []);

  async function mesajGonder(e) {
    e.preventDefault();
    if (!yeniMesaj.trim() || seansSonlandi) return;
    const metin = yeniMesaj.trim();
    setYeniMesaj("");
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
    }
  }

  async function medyaHazirla() {
    const kisitlar = {
      video: seciliKameraId ? { deviceId: { exact: seciliKameraId } } : true,
      audio: seciliMikrofonId ? { deviceId: { exact: seciliMikrofonId } } : true,
    };
    const stream = await navigator.mediaDevices.getUserMedia(kisitlar);
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    // İzin sonrası cihaz etiketlerini tazele
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          setKameralar(list.filter((d) => d.kind === "videoinput"));
          setMikrofonlar(list.filter((d) => d.kind === "audioinput"));
        })
        .catch(() => {});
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

    pc.oniceconnectionstatechange = () => {
      const durum = pc.iceConnectionState;
      setIceDurumu(durum);
      if (durum === "failed" || durum === "disconnected") {
        setHata("Ağ bağlantısında kesinti algılandı. 'Bağlantıyı Yenile' butonunu deneyebilirsiniz.");
      } else if (durum === "connected" || durum === "completed") {
        setHata("");
      }
    };

    return pc;
  }

  async function seansiBaslat() {
    setHata("");
    setBilgi("");
    setGecenSaniye(0);
    sonlandirmaBasladiRef.current = false;
    setSeansSonlandi(false);
    setCagriDurumu("baglaniyor");
    try {
      const pc = await medyaHazirla();
      const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
      const offerCandidates = collection(callDoc, "offerCandidates");
      const answerCandidates = collection(callDoc, "answerCandidates");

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
        status: "active",
        endedByName: "",
        offer: { sdp: offerDescription.sdp, type: offerDescription.type },
        updatedAt: serverTimestamp(),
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

  async function seansaKatil() {
    setHata("");
    setBilgi("");
    setGecenSaniye(0);
    sonlandirmaBasladiRef.current = false;
    setCagriDurumu("baglaniyor");
    try {
      const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
      const callSnap = await getDoc(callDoc);

      if (!callSnap.exists() || !callSnap.data().offer || callSnap.data().status === "ended") {
        setHata("Uzman henüz aktif bir görüntülü seans başlatmadı. Lütfen birkaç saniye sonra tekrar deneyin.");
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

  function yerelMedyayiKapat() {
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
    setGecenSaniye(0);
    setKameraAcik(true);
    setMikrofonAcik(true);
  }

  async function gorusmeyiBitir() {
    try {
      const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
      await setDoc(
        callDoc,
        {
          status: "ended",
          endedById: user.uid,
          endedByName: userData.adSoyad,
          endedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      console.error("Seans durumu güncellenemedi:", err);
    }
    sonlandirmayiIsle(userData.adSoyad);
  }

  async function ozelNotKaydet(e) {
    e.preventDefault();
    if (!isUzman) return;
    setNotKaydediliyor(true);
    setHata("");
    setBilgi("");

    try {
      const noteRef = doc(db, "privateExpertNotes", privateNoteDocId);
      await setDoc(
        noteRef,
        {
          uzmanId: randevu.uzmanId,
          danisanId: randevu.danisanId,
          danisanAdi: randevu.danisanAdi,
          notMetni: ozelNotDefteri.trim(),
          guncellenmeTarihi: serverTimestamp(),
        },
        { merge: true }
      );
      setBilgi(`${randevu.danisanAdi} için özel not defteriniz kaydedildi.`);
    } catch (err) {
      setHata("Özel not kaydedilemedi: " + err.message);
    } finally {
      setNotKaydediliyor(false);
    }
  }

  async function danisanOzetiKaydet(e) {
    e.preventDefault();
    if (!isUzman) return;
    setOzetKaydediliyor(true);
    setHata("");
    setBilgi("");
    try {
      await updateDoc(doc(db, "appointments", randevu.id), {
        uzmanOzeti: uzmanOzeti.trim(),
        uzmanOzetiTarihi: serverTimestamp(),
      });
      setBilgi("Seans özeti ve öneriler danışanın paneline gönderildi.");
    } catch (err) {
      setHata("Seans özeti kaydedilemedi: " + err.message);
    } finally {
      setOzetKaydediliyor(false);
    }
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

  async function kameraCihaziSec(yeniDeviceId) {
    setSeciliKameraId(yeniDeviceId);
    if (!localStreamRef.current) return;
    try {
      const yeniStream = await navigator.mediaDevices.getUserMedia({
        video: yeniDeviceId ? { deviceId: { exact: yeniDeviceId } } : true,
      });
      const yeniVideoTrack = yeniStream.getVideoTracks()[0];
      if (!yeniVideoTrack) return;
      yeniVideoTrack.enabled = kameraAcik;

      if (pcRef.current) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
        if (sender) await sender.replaceTrack(yeniVideoTrack);
      }

      localStreamRef.current.getVideoTracks().forEach((eski) => {
        localStreamRef.current.removeTrack(eski);
        eski.stop();
      });
      localStreamRef.current.addTrack(yeniVideoTrack);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
    } catch (err) {
      setHata("Kamera değiştirilemedi: " + err.message);
    }
  }

  async function mikrofonCihaziSec(yeniDeviceId) {
    setSeciliMikrofonId(yeniDeviceId);
    if (!localStreamRef.current) return;
    try {
      const yeniStream = await navigator.mediaDevices.getUserMedia({
        audio: yeniDeviceId ? { deviceId: { exact: yeniDeviceId } } : true,
      });
      const yeniAudioTrack = yeniStream.getAudioTracks()[0];
      if (!yeniAudioTrack) return;
      yeniAudioTrack.enabled = mikrofonAcik;

      if (pcRef.current) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "audio");
        if (sender) await sender.replaceTrack(yeniAudioTrack);
      }

      localStreamRef.current.getAudioTracks().forEach((eski) => {
        localStreamRef.current.removeTrack(eski);
        eski.stop();
      });
      localStreamRef.current.addTrack(yeniAudioTrack);
    } catch (err) {
      setHata("Mikrofon değiştirilemedi: " + err.message);
    }
  }

  async function baglantiyiYenile() {
    yerelMedyayiKapat();
    if (isUzman) {
      await seansiBaslat();
    } else {
      await seansaKatil();
    }
  }

  const sonBesDakika = gecenSaniye >= SEANS_HEDEF_SANIYE - 300 && gecenSaniye < SEANS_HEDEF_SANIYE;
  const sureDoldu = gecenSaniye >= SEANS_HEDEF_SANIYE;

  return (
    <div>
      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>
            Canlı Seans Odası — {isUzman ? randevu.danisanAdi : randevu.uzmanAdi}
          </h3>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Randevu: {randevu.tarih} — {randevu.saat} • Görüşmeler KVKK gereği kayıt altına alınmaz •{" "}
            <strong style={{ color: turnAktifMi ? "var(--success-text)" : "var(--text-muted)" }}>
              {turnAktifMi ? "STUN + TURN Relay Aktif" : "WebRTC STUN"}
            </strong>
            {iceDurumu && ` (${iceDurumu})`}
          </p>
        </div>
        <button
          onClick={() => {
            if (!isUzman && seansSonlandi) {
              danisanAnaEkranaDon();
            } else {
              yerelMedyayiKapat();
              kapat();
            }
          }}
          className="btn btn-secondary"
        >
          Panele Dön
        </button>
      </div>

      {/* Danışan ekranı: Görüşme sonlandırıldı + 3 sn geri sayım + Ana Ekrana Dön butonu */}
      {!isUzman && seansSonlandi && (
        <div
          className="card"
          style={{
            marginBottom: "18px",
            borderColor: "#f3c6cd",
            background: "var(--danger-bg)",
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "10px",
          }}
        >
          <div style={{ color: "var(--danger-text)", fontSize: "15px", fontWeight: 700 }}>
            Görüşme sonlandırıldı.
          </div>
          <div style={{ color: "var(--text-muted)", fontSize: "13px" }}>
            <strong>{kalanSaniye}</strong> saniye içinde otomatik olarak ana ekrana yönlendirileceksiniz...
          </div>
          <button onClick={danisanAnaEkranaDon} className="btn btn-primary">
            Ana Ekrana Dön
          </button>
        </div>
      )}

      {/* Uzman ekranı: Aynı yerde kalır */}
      {isUzman && seansSonlandi && (
        <div className="alert-error" style={{ borderWidth: "1.5px" }}>
          <strong>Görüşme sonlandırıldı.</strong> ({sonlandiranKisi} tarafından kapatıldı.) İsterseniz notlarınızı tamamlayıp panele dönebilirsiniz.
        </div>
      )}

      {bilgi && <div className="alert-success">{bilgi}</div>}
      {hata && <div className="alert-error">{hata}</div>}

      <div className="session-grid">
        <div className="card" style={{ background: "#171113", color: "#fff", borderColor: "#2c1f24" }}>
          <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#0b0809", borderRadius: "12px", overflow: "hidden" }}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }}
            />

            {/* Seans Süre Sayacı */}
            {cagriDurumu === "bagli" && (
              <div
                style={{
                  position: "absolute",
                  top: "12px",
                  left: "12px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  backdropFilter: "blur(8px)",
                  background: sureDoldu
                    ? "rgba(185, 37, 56, 0.9)"
                    : sonBesDakika
                      ? "rgba(184, 115, 24, 0.9)"
                      : "rgba(23, 17, 19, 0.72)",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.2)",
                }}
              >
                {sureFormatla(gecenSaniye)} / 50:00
                {sonBesDakika && " • Son 5 dk"}
                {sureDoldu && " • Süre Doldu"}
              </div>
            )}

            {cagriDurumu !== "bagli" && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  background: "rgba(11, 8, 9, 0.78)",
                  fontSize: "14.5px",
                  textAlign: "center",
                  padding: "20px",
                  lineHeight: "1.6",
                }}
              >
                {seansSonlandi ? (
                  !isUzman ? (
                    <>
                      <div style={{ fontWeight: 700, fontSize: "16px" }}>Görüşme sonlandırıldı.</div>
                      <div style={{ fontSize: "13px", opacity: 0.85 }}>
                        {kalanSaniye} saniye içinde ana ekrana dönülüyor...
                      </div>
                      <button onClick={danisanAnaEkranaDon} className="btn btn-light">
                        Ana Ekrana Dön
                      </button>
                    </>
                  ) : (
                    <div style={{ fontWeight: 700 }}>Görüşme sonlandırıldı.</div>
                  )
                ) : cagriDurumu === "hazir" ? (
                  isUzman
                    ? "Görüntülü görüşmeyi başlatmak için aşağıdaki 'Seansı Başlat' butonuna basın."
                    : "Uzman seansı başlattığında 'Seansa Katıl' butonuna basın."
                ) : (
                  "Karşı tarafın bağlanması bekleniyor..."
                )}
              </div>
            )}

            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={{
                position: "absolute",
                bottom: "10px",
                right: "10px",
                width: "clamp(104px, 28vw, 165px)",
                aspectRatio: "16 / 10",
                height: "auto",
                objectFit: "cover",
                objectPosition: "center top",
                borderRadius: "10px",
                border: "2px solid rgba(255,255,255,0.85)",
                background: "#241b1e",
                transform: "scaleX(-1)",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "16px", flexWrap: "wrap" }}>
            {cagriDurumu === "hazir" ? (
              isUzman ? (
                <button onClick={seansiBaslat} className="btn btn-success">
                  {seansSonlandi ? "Yeni Seans Başlat" : "Seansı Başlat (Odayı Aç)"}
                </button>
              ) : (
                <button onClick={seansaKatil} className="btn btn-light" disabled={seansSonlandi}>
                  Seansa Katıl
                </button>
              )
            ) : (
              <>
                <button onClick={mikrofonDegistir} className="btn btn-secondary">
                  {mikrofonAcik ? "Mikrofonu Kapat" : "Mikrofonu Aç"}
                </button>
                <button onClick={kameraDegistir} className="btn btn-secondary">
                  {kameraAcik ? "Kamerayı Kapat" : "Kamerayı Aç"}
                </button>
                <button type="button" onClick={baglantiyiYenile} className="btn btn-secondary">
                  🔄 Bağlantıyı Yenile
                </button>
                <button onClick={gorusmeyiBitir} className="btn btn-danger">
                  Görüşmeyi Bitir
                </button>
              </>
            )}
          </div>

          {/* Kamera ve Mikrofon Cihaz Seçimi */}
          {(kameralar.length > 1 || mikrofonlar.length > 1) && (
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "12px" }}>
              {kameralar.length > 1 && (
                <select
                  className="input-field"
                  value={seciliKameraId}
                  onChange={(e) => kameraCihaziSec(e.target.value)}
                  style={{ flex: "1 1 180px", background: "#21181b", color: "#fff", borderColor: "#3d2d33", padding: "7px 10px", fontSize: "12.5px" }}
                >
                  <option value="">Varsayılan Kamera</option>
                  {kameralar.map((k, idx) => (
                    <option key={k.deviceId || idx} value={k.deviceId}>
                      🎥 {k.label || `Kamera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
              {mikrofonlar.length > 1 && (
                <select
                  className="input-field"
                  value={seciliMikrofonId}
                  onChange={(e) => mikrofonCihaziSec(e.target.value)}
                  style={{ flex: "1 1 180px", background: "#21181b", color: "#fff", borderColor: "#3d2d33", padding: "7px 10px", fontSize: "12.5px" }}
                >
                  <option value="">Varsayılan Mikrofon</option>
                  {mikrofonlar.map((m, idx) => (
                    <option key={m.deviceId || idx} value={m.deviceId}>
                      🎙️ {m.label || `Mikrofon ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Uzman için danışanın doldurduğu seans öncesi hazırlık formu özeti */}
          {isUzman && randevu.hazirlikFormu && (
            <div className="card-soft" style={{ marginTop: "14px", background: "#1f1a24", borderColor: "#3a2f46", color: "#fff", fontSize: "12.5px" }}>
              <div style={{ fontWeight: 700, marginBottom: "4px" }}>📋 Danışan Seans Öncesi Hazırlık Formu</div>
              <div><strong>Önceki Destek:</strong> {randevu.hazirlikFormu.oncekiDestek}</div>
              <div><strong>Öncelikli Konu:</strong> {randevu.hazirlikFormu.oncelikliKonu || "-"}</div>
              {randevu.hazirlikFormu.beklenti && (
                <div><strong>Beklenti:</strong> {randevu.hazirlikFormu.beklenti}</div>
              )}
            </div>
          )}

          {/* Yalnızca uzman için: danışana yansımayan özel not defteri + danışana görünür seans özeti */}
          {isUzman && (
            <>
              <div className="card-soft" style={{ marginTop: "18px", background: "#21181b", borderColor: "#35262c", color: "#fff" }}>
                <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "4px" }}>
                  Özel Not Defteri — {randevu.danisanAdi} (Danışana Yansımaz)
                </div>
                <p style={{ margin: "0 0 10px", fontSize: "12.5px", color: "rgba(255,255,255,0.75)" }}>
                  Bu hastaya özel klinik notlarınız kalıcı olarak saklanır, silinmez ve danışana gösterilmez.
                </p>
                <form onSubmit={ozelNotKaydet} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <textarea
                    rows={3}
                    className="textarea-field"
                    placeholder={`${randevu.danisanAdi} için özel not yazın...`}
                    value={ozelNotDefteri}
                    onChange={(e) => setOzelNotDefteri(e.target.value)}
                    style={{ background: "#171113", color: "#fff", borderColor: "#3d2d33" }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={notKaydediliyor} className="btn btn-light btn-sm">
                      {notKaydediliyor ? "Kaydediliyor..." : "Özel Notu Kaydet"}
                    </button>
                  </div>
                </form>
              </div>

              <div className="card-soft" style={{ marginTop: "12px", background: "#1a231e", borderColor: "#2c4236", color: "#fff" }}>
                <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "4px" }}>
                  Seans Özeti & Haftalık Öneriler (Danışana Görünür)
                </div>
                <p style={{ margin: "0 0 10px", fontSize: "12.5px", color: "rgba(255,255,255,0.78)" }}>
                  Danışanın kendi randevularım ekranından okuyabileceği seans özeti veya ev egzersizi notu.
                </p>
                <form onSubmit={danisanOzetiKaydet} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <textarea
                    rows={3}
                    className="textarea-field"
                    placeholder="Örn: Bu hafta günde 2 kez 4-7-8 nefes egzersizi ve duygu günlüğü tutmanız önerilir..."
                    value={uzmanOzeti}
                    onChange={(e) => setUzmanOzeti(e.target.value)}
                    style={{ background: "#121915", color: "#fff", borderColor: "#2f4a3b" }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={ozetKaydediliyor} className="btn btn-success btn-sm">
                      {ozetKaydediliyor ? "Gönderiliyor..." : "Danışanla Paylaş"}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </div>

        <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", height: "495px" }}>
          <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)", fontWeight: 700, fontSize: "14px" }}>
            Seans İçi Mesajlaşma
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "14px", display: "flex", flexDirection: "column", gap: "10px", background: "var(--bg-soft)" }}>
            {mesajlar.length === 0 ? (
              <p style={{ fontSize: "13px", color: "var(--text-muted)", textAlign: "center", marginTop: "24px" }}>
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
                      background: benim ? "var(--primary)" : "var(--bg-surface)",
                      color: benim ? "#fff" : "var(--text-main)",
                      border: benim ? "none" : "1px solid var(--border)",
                      padding: "9px 13px",
                      borderRadius: "12px",
                      maxWidth: "85%",
                      fontSize: "13px",
                    }}
                  >
                    <div style={{ fontSize: "11px", opacity: 0.75, marginBottom: "2px", fontWeight: 700 }}>
                      {m.senderName}
                    </div>
                    <div>{m.text}</div>
                  </div>
                );
              })
            )}
            {seansSonlandi && (
              <div
                style={{
                  textAlign: "center",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "var(--danger-text)",
                  background: "var(--danger-bg)",
                  padding: "8px 12px",
                  borderRadius: "8px",
                }}
              >
                Görüşme sonlandırıldı.
              </div>
            )}
            <div ref={mesajSonuRef} />
          </div>

          <form onSubmit={mesajGonder} style={{ display: "flex", borderTop: "1px solid var(--border)", padding: "10px", gap: "8px", background: "var(--bg-surface)" }}>
            <input
              type="text"
              className="input-field"
              placeholder={seansSonlandi ? "Görüşme sonlandırıldı" : "Mesaj yazın..."}
              value={yeniMesaj}
              onChange={(e) => setYeniMesaj(e.target.value)}
              disabled={seansSonlandi}
            />
            <button type="submit" className="btn btn-primary" disabled={seansSonlandi}>
              Gönder
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
