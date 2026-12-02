import { useEffect, useRef, useState } from "react";

export default function MediaPermissionCheck() {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [durum, setDurum] = useState("bekliyor"); // bekliyor | izin_verildi | reddedildi
  const [hataMesaji, setHataMesaji] = useState("");

  async function izinIste() {
    setHataMesaji("");
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setStream(mediaStream);
      setDurum("izin_verildi");
    } catch (err) {
      setDurum("reddedildi");
      if (err.name === "NotAllowedError") {
        setHataMesaji("Kamera veya mikrofon izni reddedildi. Tarayıcı adres çubuğundan izin verebilirsiniz.");
      } else if (err.name === "NotFoundError") {
        setHataMesaji("Bilgisayarınızda bağlı bir kamera veya mikrofon bulunamadı.");
      } else {
        setHataMesaji("Donanım hatası: " + err.message);
      }
    }
  }

  function kamerayiKapat() {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
      setDurum("bekliyor");
    }
  }

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  return (
    <div style={{ border: "1px solid #ddd", borderRadius: "8px", padding: "16px", maxWidth: "460px", marginTop: "20px" }}>
      <h4 style={{ marginTop: 0 }}>Kamera ve Mikrofon Kontrolü</h4>
      <p style={{ fontSize: "13px", color: "#555" }}>
        Online görüntülü seanslara katılabilmek için tarayıcıdan kamera ve mikrofon izni vermeniz gerekir.
      </p>

      {durum !== "izin_verildi" ? (
        <button onClick={izinIste} style={{ padding: "10px 16px", cursor: "pointer" }}>
          Kamera ve Mikrofon İzni Ver / Test Et
        </button>
      ) : (
        <button onClick={kamerayiKapat} style={{ padding: "10px 16px", cursor: "pointer" }}>
          Testi Bitir (Kamerayı Kapat)
        </button>
      )}

      {durum === "izin_verildi" && (
        <div style={{ marginTop: "12px" }}>
          <p style={{ color: "green", fontSize: "13px" }}>Kamera ve mikrofon hazır.</p>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ width: "100%", borderRadius: "6px", background: "#000" }}
          />
        </div>
      )}

      {hataMesaji && <p style={{ color: "crimson", fontSize: "13px", marginTop: "10px" }}>{hataMesaji}</p>}
    </div>
  );
}
