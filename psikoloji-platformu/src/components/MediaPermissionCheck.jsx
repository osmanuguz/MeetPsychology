import { useEffect, useRef, useState } from "react";

export default function MediaPermissionCheck() {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [durum, setDurum] = useState("bekliyor");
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
    <div className="card" style={{ maxWidth: "480px", marginTop: "24px" }}>
      <h4 style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: 700 }}>Kamera ve Mikrofon Kontrolü</h4>
      <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: "0 0 14px" }}>
        Online görüntülü seanslara katılabilmek için tarayıcıdan kamera ve mikrofon izni vermeniz gerekir.
      </p>

      {durum !== "izin_verildi" ? (
        <button onClick={izinIste} className="btn btn-secondary">
          Kamera ve Mikrofon İzni Ver / Test Et
        </button>
      ) : (
        <button onClick={kamerayiKapat} className="btn btn-secondary">
          Testi Bitir (Kamerayı Kapat)
        </button>
      )}

      {durum === "izin_verildi" && (
        <div style={{ marginTop: "14px" }}>
          <div className="alert-success" style={{ padding: "7px 11px", fontSize: "12.5px" }}>
            Kamera ve mikrofon hazır.
          </div>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: "100%",
              borderRadius: "10px",
              background: "#120c0e",
              objectFit: "cover",
              objectPosition: "center top",
              transform: "scaleX(-1)",
            }}
          />
        </div>
      )}

      {hataMesaji && <div className="alert-error" style={{ marginTop: "12px" }}>{hataMesaji}</div>}
    </div>
  );
}
