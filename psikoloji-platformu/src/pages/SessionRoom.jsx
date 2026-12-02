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

const servers = {
  iceServers: [
    { urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
  ],
  iceCandidatePoolSize: 10,
};

export default function SessionRoom({ randevu, kapat }) {
  const { user, userData } = useAuth();
  const isUzman = userData.role === "uzman";

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const unsubRef = useRef([]);

  const [cagriDurumu, setCagriDurumu] = useState("hazir");
  const [seansSonlandi, setSeansSonlandi] = useState(false);
  const [sonlandiranKisi, setSonlandiranKisi] = useState("");
  const [kameraAcik, setKameraAcik] = useState(true);
  const [mikrofonAcik, setMikrofonAcik] = useState(true);
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");

  // Her hastaya/danışana özel kalıcı notlar (uzman notu + danışan notu)
  const patientNoteDocId = `${randevu.uzmanId}_${randevu.danisanId}`;
  const [uzmanHastayaNot, setUzmanHastayaNot] = useState(randevu.uzmanNotu || "");
  const [danisanKendiNotu, setDanisanKendiNotu] = useState(randevu.danisanNotu || "");
  const [notKaydediliyor, setNotKaydediliyor] = useState(false);

  // Görüşme bitince çıkan opsiyonel not kutusu
  const [bitisNotKutusuAcik, setBitisNotKutusuAcik] = useState(false);

  const [mesajlar, setMesajlar] = useState([]);
  const [yeniMesaj, setYeniMesaj] = useState("");
  const mesajSonuRef = useRef(null);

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

  // Hastaya özel kalıcı notları canlı dinle (silinmez, korunur)
  useEffect(() => {
    const noteRef = doc(db, "patientNotes", patientNoteDocId);
    const unsubNote = onSnapshot(noteRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data.uzmanNotu === "string") {
          setUzmanHastayaNot(data.uzmanNotu);
        }
        if (typeof data.danisanNotu === "string") {
          setDanisanKendiNotu(data.danisanNotu);
        }
      }
    });
    return () => unsubNote();
  }, [patientNoteDocId]);

  // İki tarafta seans sonlandırıldığında anında haberdar ol
  useEffect(() => {
    const callDoc = doc(db, "appointments", randevu.id, "webrtc", "signal");
    const unsubRoom = onSnapshot(callDoc, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status === "ended") {
        setSeansSonlandi(true);
        setSonlandiranKisi(data.endedByName || "Bir taraf");
        yerelMedyayiKapat();
      } else if (data.status === "active") {
        setSeansSonlandi(false);
        setSonlandiranKisi("");
      }
    });
    return () => unsubRoom();
  }, [randevu.id]);

  useEffect(() => {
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

  async function seansiBaslat() {
    setHata("");
    setBilgi("");
    setBitisNotKutusuAcik(false);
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
    setKameraAcik(true);
    setMikrofonAcik(true);
  }

  async function gorusmeyiBitir() {
    yerelMedyayiKapat();
    setSeansSonlandi(true);
    setSonlandiranKisi(userData.adSoyad);
    if (isUzman) {
      setBitisNotKutusuAcik(true);
    }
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
      setHata("Seans durumu güncellenemedi: " + err.message);
    }
  }

  // Kalıcı not kaydı: hem hastaya özel patientNotes dokümanına hem de mevcut randevuya işlenir (silinmez)
  async function kaliciNotKaydet(e) {
    if (e) e.preventDefault();
    setNotKaydediliyor(true);
    setHata("");
    setBilgi("");

    try {
      const noteRef = doc(db, "patientNotes", patientNoteDocId);
      const apptRef = doc(db, "appointments", randevu.id);

      if (isUzman) {
        const temizUzmanNotu = uzmanHastayaNot.trim();
        await setDoc(
          noteRef,
          {
            uzmanId: randevu.uzmanId,
            danisanId: randevu.danisanId,
            danisanAdi: randevu.danisanAdi,
            uzmanNotu: temizUzmanNotu,
            uzmanNotuGuncellenmeTarihi: serverTimestamp(),
          },
          { merge: true }
        );
        await updateDoc(apptRef, {
          uzmanNotu: temizUzmanNotu,
          uzmanNotuEkleyenId: user.uid,
          uzmanNotuTarihi: serverTimestamp(),
        });
        setBilgi(`${randevu.danisanAdi} için kalıcı uzman notu kaydedildi.`);
      } else {
        const temizDanisanNotu = danisanKendiNotu.trim();
        await setDoc(
          noteRef,
          {
            uzmanId: randevu.uzmanId,
            danisanId: randevu.danisanId,
            danisanAdi: randevu.danisanAdi,
            danisanNotu: temizDanisanNotu,
            danisanNotuGuncellenmeTarihi: serverTimestamp(),
          },
          { merge: true }
        );
        await updateDoc(apptRef, {
          danisanNotu: temizDanisanNotu,
          danisanNotuTarihi: serverTimestamp(),
        });
        setBilgi("Kişisel seans notunuz kalıcı olarak kaydedildi.");
      }

      setBitisNotKutusuAcik(false);
    } catch (err) {
      setHata("Not kaydedilemedi: " + err.message);
    } finally {
      setNotKaydediliyor(false);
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

  return (
    <div>
      <div className="section-header" style={{ marginTop: 0 }}>
        <div>
          <h3 className="page-heading" style={{ fontSize: "21px" }}>
            Canlı Seans Odası — {isUzman ? randevu.danisanAdi : randevu.uzmanAdi}
          </h3>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Randevu: {randevu.tarih} — {randevu.saat} • Görüşmeler KVKK gereği kayıt altına alınmaz.
          </p>
        </div>
        <button
          onClick={() => {
            yerelMedyayiKapat();
            kapat();
          }}
          className="btn btn-secondary"
        >
          Panele Dön
        </button>
      </div>

      {seansSonlandi && (
        <div className="alert-error" style={{ borderWidth: "1.5px" }}>
          <strong>Sohbet ve görüşme sonlandırıldı.</strong> ({sonlandiranKisi} tarafından kapatıldı.)
        </div>
      )}

      {bilgi && <div className="alert-success">{bilgi}</div>}
      {hata && <div className="alert-error">{hata}</div>}

      {/* Görüşme sonu opsiyonel not kutusu (uzman için) */}
      {isUzman && bitisNotKutusuAcik && (
        <section className="card" style={{ marginBottom: "18px", borderColor: "var(--primary)" }}>
          <h4 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--primary)" }}>
            Görüşme Sonu Notu — {randevu.danisanAdi}
          </h4>
          <p style={{ margin: "0 0 12px", fontSize: "13px", color: "var(--text-muted)" }}>
            Bu hastaya özel notunuz kalıcı olarak saklanır ve silinmez. İstemezseniz iptal edebilirsiniz.
          </p>
          <form onSubmit={kaliciNotKaydet} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <textarea
              rows={3}
              className="textarea-field"
              placeholder={`${randevu.danisanAdi} için kalıcı seans notu...`}
              value={uzmanHastayaNot}
              onChange={(e) => setUzmanHastayaNot(e.target.value)}
            />
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="submit" disabled={notKaydediliyor} className="btn btn-primary">
                {notKaydediliyor ? "Kaydediliyor..." : "Notu Kaydet"}
              </button>
              <button
                type="button"
                onClick={() => setBitisNotKutusuAcik(false)}
                className="btn btn-secondary"
              >
                İptal
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="session-grid">
        <div className="card" style={{ background: "#171113", color: "#fff", borderColor: "#2c1f24" }}>
          <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#0b0809", borderRadius: "12px", overflow: "hidden" }}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }}
            />
            {cagriDurumu !== "bagli" && (
              <div style={{
                position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(11, 8, 9, 0.72)", fontSize: "14.5px", textAlign: "center", padding: "20px", lineHeight: "1.6"
              }}>
                {seansSonlandi
                  ? "Sohbet sonlandırıldı."
                  : cagriDurumu === "hazir"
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
                <>
                  <button onClick={seansiBaslat} className="btn btn-success">
                    {seansSonlandi ? "Yeni Seans Başlat" : "Seansı Başlat (Odayı Aç)"}
                  </button>
                  {seansSonlandi && !bitisNotKutusuAcik && (
                    <button onClick={() => setBitisNotKutusuAcik(true)} className="btn btn-secondary">
                      Not Bırak
                    </button>
                  )}
                </>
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
                <button onClick={gorusmeyiBitir} className="btn btn-danger">
                  Görüşmeyi Bitir
                </button>
              </>
            )}
          </div>

          {/* Görüşme sırasında da her an yazılabilen kalıcı not alanı */}
          <div className="card-soft" style={{ marginTop: "18px", background: "#21181b", borderColor: "#35262c", color: "#fff" }}>
            <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "4px" }}>
              {isUzman
                ? `${randevu.danisanAdi} İçin Kalıcı Not Defteri`
                : "Kişisel Seans Notum (Kalıcı)"}
            </div>
            <p style={{ margin: "0 0 10px", fontSize: "12.5px", color: "rgba(255,255,255,0.75)" }}>
              {isUzman
                ? "Görüşme sırasında bu hastaya özel yazdığınız notlar silinmez ve danışana yansır."
                : "Görüşme sırasında aldığınız notlar kalıcı olarak kaydedilir ve silinmez."}
            </p>
            <form onSubmit={kaliciNotKaydet} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <textarea
                rows={3}
                className="textarea-field"
                placeholder={
                  isUzman
                    ? `${randevu.danisanAdi} için not yazın...`
                    : "Kendi notlarınızı yazın..."
                }
                value={isUzman ? uzmanHastayaNot : danisanKendiNotu}
                onChange={(e) =>
                  isUzman
                    ? setUzmanHastayaNot(e.target.value)
                    : setDanisanKendiNotu(e.target.value)
                }
                style={{ background: "#171113", color: "#fff", borderColor: "#3d2d33" }}
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" disabled={notKaydediliyor} className="btn btn-light btn-sm">
                  {notKaydediliyor ? "Kaydediliyor..." : "Notu Kaydet"}
                </button>
              </div>
            </form>
          </div>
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
                      background: benim ? "var(--primary)" : "#fff",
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
              <div style={{
                textAlign: "center",
                fontSize: "12px",
                fontWeight: 700,
                color: "var(--danger-text)",
                background: "var(--danger-bg)",
                padding: "8px 12px",
                borderRadius: "8px",
              }}>
                Sohbet sonlandırıldı.
              </div>
            )}
            <div ref={mesajSonuRef} />
          </div>

          <form onSubmit={mesajGonder} style={{ display: "flex", borderTop: "1px solid var(--border)", padding: "10px", gap: "8px", background: "#fff" }}>
            <input
              type="text"
              className="input-field"
              placeholder={seansSonlandi ? "Sohbet sonlandırıldı" : "Mesaj yazın..."}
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