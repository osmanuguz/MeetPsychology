import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const TESTS = [
  {
    id: "stress",
    title: "Stres & Tükenmişlik Ölçeği",
    expertHint: "Klinik Psikoloji / İş & Kariyer Danışmanlığı",
    questions: [
      "Son iki haftada günlük sorumluluklarınızın altında ezildiğinizi hissettiniz mi?",
      "Küçük aksilikler karşısında normalden daha çabuk gerildiğiniz oldu mu?",
      "Dinlenmeye vakit ayırsanız bile zihninizin durmadığını hissediyor musunuz?",
      "Odaklanmakta zorlandığınız günler arttı mı?",
      "Sabahları güne başlamak için enerjinizin düşük olduğunu hissediyor musunuz?",
    ],
  },
  {
    id: "anxiety",
    title: "Kaygı Farkındalık Ölçeği",
    expertHint: "Bilişsel Davranışçı Terapi (BDT) Uzmanı",
    questions: [
      "Gelecekle ilgili kontrol edemediğiniz endişeler zihninizi sıkça meşgul ediyor mu?",
      "Kötü bir şey olacakmış hissiyle bedensel gerginlik yaşadınız mı?",
      "Rahatlamak ve gevşemek istediğinizde bunu başarmakta zorlanıyor musunuz?",
      "Karar verirken 'ya yanlış olursa' düşüncesi sizi sıkça durduruyor mu?",
      "Yeni durumlarda aşırı tedirginlik hissediyor musunuz?",
    ],
  },
  {
    id: "sleep",
    title: "Uyku Kalitesi Ölçeği",
    expertHint: "Uyku Hijyeni & Stres Yönetimi Danışmanlığı",
    questions: [
      "Uykuya dalmanız sık sık 30 dakikadan uzun sürüyor mu?",
      "Gece uyanıp tekrar uykuya geçmekte zorlandığınız oluyor mu?",
      "Yatmadan önce telefon/ekran kullanımı uykunuzu geciktiriyor mu?",
      "Sabah uyandığınızda yeterince dinlenmiş hissetmediğiniz oluyor mu?",
      "Gün içinde uykusuzluk kaynaklı yorgunluk yaşıyor musunuz?",
    ],
  },
];

const CHOICES = [
  { label: "Hiç", val: 0 },
  { label: "Bazen", val: 1 },
  { label: "Sık sık", val: 2 },
  { label: "Neredeyse her gün", val: 3 },
];

export default function WellnessExtraTools() {
  const { user } = useAuth();
  const { bildirimGoster } = useToast();

  // Guided Meditation Timer
  const [medMin, setMedMin] = useState(3);
  const [medSec, setMedSec] = useState(180);
  const [medRunning, setMedRunning] = useState(false);
  const [ambient, setAmbient] = useState("🌧️ Yağmur Sesi");

  // Self-Assessment Tests
  const [activeTestId, setActiveTestId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [testDone, setTestDone] = useState(false);

  // Synced Safety Plan & Gratitude Journal (shared with mobile app via Firestore users/{uid})
  const [calm, setCalm] = useState("Derin nefes almak, yürüyüşe çıkmak, sevdiğim müziği açmak");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [gratitudeInput, setGratitudeInput] = useState("");
  const [gratitudeLogs, setGratitudeLogs] = useState([]);

  // İyi Oluş Panosu & Günlük Alışkanlık Takip Sistemi (Firestore users/{uid}.wellnessBoard senkron)
  const todayKey = new Date().toISOString().slice(0, 10);
  const [habits, setHabits] = useState([
    "💧 8 Bardak Su İçtim",
    "🚶 20 dk Yürüyüş / Hareket",
    "🧘 Nefes veya Meditasyon Yaptım",
    "📵 Yatmadan 45 dk Ekransız",
    "📓 Duygu Günlüğümü Yazdım",
  ]);
  const [completedByDate, setCompletedByDate] = useState({});
  const [newHabitInput, setNewHabitInput] = useState("");

  useEffect(() => {
    if (!medRunning) return undefined;
    const t = setInterval(() => {
      setMedSec((s) => {
        if (s <= 1) {
          setMedRunning(false);
          bildirimGoster?.("🎧 Meditasyon seansı tamamlandı!", "success");
          return medMin * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [medRunning, medMin, bildirimGoster]);

  useEffect(() => {
    if (!user?.uid) return;
    getDoc(doc(db, "users", user.uid))
      .then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        if (d.safetyPlan) {
          if (d.safetyPlan.calm) setCalm(d.safetyPlan.calm);
          if (d.safetyPlan.contactName) setContactName(d.safetyPlan.contactName);
          if (d.safetyPlan.contactPhone) setContactPhone(d.safetyPlan.contactPhone);
        }
        if (Array.isArray(d.gratitudeLogs)) {
          setGratitudeLogs(d.gratitudeLogs);
        }
        if (d.wellnessBoard) {
          if (Array.isArray(d.wellnessBoard.habits) && d.wellnessBoard.habits.length > 0) {
            setHabits(d.wellnessBoard.habits);
          }
          if (d.wellnessBoard.completedByDate && typeof d.wellnessBoard.completedByDate === "object") {
            setCompletedByDate(d.wellnessBoard.completedByDate);
          }
        }
      })
      .catch(() => {});
  }, [user?.uid]);

  const todayDone = Array.isArray(completedByDate[todayKey]) ? completedByDate[todayKey] : [];
  const boardPct = Math.round((habits.filter((h) => todayDone.includes(h)).length / Math.max(1, habits.length)) * 100);
  const streakDays = Math.max(1, Object.values(completedByDate).filter((v) => Array.isArray(v) && v.length > 0).length);

  async function saveBoard(nextHabits, nextByDate) {
    if (!user?.uid) return;
    await setDoc(
      doc(db, "users", user.uid),
      { wellnessBoard: { habits: nextHabits, completedByDate: nextByDate, updatedAt: new Date().toISOString() } },
      { merge: true }
    );
  }

  function toggleHabit(h) {
    const nextToday = todayDone.includes(h) ? todayDone.filter((x) => x !== h) : [...todayDone, h];
    const nextByDate = { ...completedByDate, [todayKey]: nextToday };
    setCompletedByDate(nextByDate);
    saveBoard(habits, nextByDate);
  }

  function addHabit(e) {
    e.preventDefault();
    const txt = newHabitInput.trim();
    if (!txt) return;
    const label = txt.startsWith("✨") ? txt : `✨ ${txt}`;
    if (!habits.includes(label)) {
      const nextHabits = [...habits, label];
      setHabits(nextHabits);
      saveBoard(nextHabits, completedByDate);
    }
    setNewHabitInput("");
  }

  async function saveSafetyPlan() {
    if (!user?.uid) return;
    await setDoc(
      doc(db, "users", user.uid),
      { safetyPlan: { calm: calm.trim(), contactName: contactName.trim(), contactPhone: contactPhone.trim() } },
      { merge: true }
    );
    bildirimGoster?.("🆘 Kişisel Güvenlik Planınız web & mobil hesabınızla senkronize kaydedildi.", "success");
  }

  async function addGratitude(e) {
    e.preventDefault();
    if (!gratitudeInput.trim() || !user?.uid) return;
    const today = new Date().toLocaleDateString("tr-TR");
    const updated = [{ date: today, text: gratitudeInput.trim() }, ...gratitudeLogs].slice(0, 30);
    setGratitudeLogs(updated);
    setGratitudeInput("");
    await setDoc(doc(db, "users", user.uid), { gratitudeLogs: updated }, { merge: true });
    bildirimGoster?.("📓 İyi anı kaydedildi (mobil uygulamanızla senkronize).", "success");
  }

  const activeTest = TESTS.find((t) => t.id === activeTestId);
  const testScore = Object.values(answers).reduce((a, b) => a + b, 0);

  return (
    <div style={{ display: "grid", gap: "18px", marginTop: "18px" }}>
      {/* 0. İYİ OLUŞ PANOSU & GÜNLÜK TAKİP SİSTEMİ */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>📋 İyi Oluş Panosu &amp; Günlük Takip (Web &amp; Mobil Senkron)</h3>
          <span style={{ fontWeight: 800, color: "var(--primary)", fontSize: "13px" }}>
            🔥 {streakDays} Gün Seri • %{boardPct} Tamamlandı
          </span>
        </div>
        <div style={{ height: "10px", background: "var(--bg-soft)", borderRadius: "99px", overflow: "hidden", margin: "10px 0 12px" }}>
          <div style={{ width: `${boardPct}%`, height: "100%", background: "var(--primary)", transition: "width 0.25s" }} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "8px", marginBottom: "12px" }}>
          {habits.map((h) => {
            const done = todayDone.includes(h);
            return (
              <label
                key={h}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "9px 11px",
                  borderRadius: "10px",
                  background: done ? "var(--bg-accent-soft, #f9eff2)" : "var(--bg-soft)",
                  border: "1px solid var(--border)",
                  cursor: "pointer",
                  fontSize: "13px",
                  textDecoration: done ? "line-through" : "none",
                }}
              >
                <input type="checkbox" checked={done} onChange={() => toggleHabit(h)} />
                <span>{h}</span>
              </label>
            );
          })}
        </div>
        <form onSubmit={addHabit} style={{ display: "flex", gap: "8px" }}>
          <input
            className="input"
            value={newHabitInput}
            onChange={(e) => setNewHabitInput(e.target.value)}
            placeholder="Yeni günlük iyi oluş hedefi ekle (ör: 10 sayfa kitap)..."
          />
          <button type="submit" className="btn btn-primary">
            + Ekle
          </button>
        </form>
      </div>

      {/* 1. Rehberli Meditasyon & Öz-Değerlendirme */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "16px" }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>🎧 Rehberli Meditasyon & Rahatlama</h3>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px" }}>
            {["🌧️ Yağmur Sesi", "🌲 Orman Esintisi", "🌙 Gece Sessizliği"].map((a) => (
              <button
                key={a}
                type="button"
                className={`btn btn-sm ${ambient === a ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setAmbient(a)}
              >
                {a}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
            <div style={{ display: "flex", gap: "6px" }}>
              {[3, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={medRunning}
                  className={`btn btn-sm ${medMin === m ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => {
                    setMedMin(m);
                    setMedSec(m * 60);
                  }}
                >
                  {m} dk
                </button>
              ))}
            </div>
            <strong style={{ fontSize: "24px", color: "var(--primary)" }}>
              {String(Math.floor(medSec / 60)).padLeft?.(2, "0") || String(Math.floor(medSec / 60)).padStart(2, "0")}:
              {String(medSec % 60).padStart(2, "0")}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={() => setMedRunning((r) => !r)}
          >
            {medRunning ? `Duraklat (${ambient})` : "Meditasyonu Başlat"}
          </button>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>📝 Psikolojik Öz-Değerlendirme Ölçekleri</h3>
          <p style={{ fontSize: "12.5px", color: "var(--text-muted)", marginTop: 0 }}>
            Bilgilendirme amaçlıdır, klinik tanı yerine geçmez.
          </p>
          {!activeTest ? (
            <div style={{ display: "grid", gap: "8px" }}>
              {TESTS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="btn btn-secondary"
                  style={{ justifyContent: "space-between", display: "flex" }}
                  onClick={() => {
                    setActiveTestId(t.id);
                    setAnswers({});
                    setTestDone(false);
                  }}
                >
                  <span>{t.title}</span>
                  <span>→</span>
                </button>
              ))}
            </div>
          ) : !testDone ? (
            <div style={{ display: "grid", gap: "10px" }}>
              <strong>{activeTest.title}</strong>
              {activeTest.questions.map((q, i) => (
                <div key={i} style={{ fontSize: "13px" }}>
                  <div style={{ marginBottom: "5px", fontWeight: 600 }}>
                    {i + 1}. {q}
                  </div>
                  <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                    {CHOICES.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        className={`btn btn-sm ${answers[i] === c.val ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => setAnswers((prev) => ({ ...prev, [i]: c.val }))}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Object.keys(answers).length < activeTest.questions.length}
                  onClick={() => setTestDone(true)}
                >
                  Sonucu Gör
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setActiveTestId(null)}>
                  Geri
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: "22px", fontWeight: 800, color: "var(--primary)" }}>
                {testScore} / {activeTest.questions.length * 3} Puan
              </div>
              <p style={{ fontSize: "13.5px" }}>
                {testScore < 5
                  ? "Düşük düzey — mevcut iyi oluş rutinlerinizi korumanız harika."
                  : testScore < 11
                  ? "Orta düzey — düzenli nefes egzersizleri ve bir uzmanla ön görüşme faydalı olabilir."
                  : "Yüksek düzey — bu yükü tek başınıza taşımayın; bir uzmanla görüşme planlamanızı öneririz."}
              </p>
              <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "10px" }}>
                Önerilen Alan: {activeTest.expertHint}
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveTestId(null)}>
                Diğer Testlere Dön
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Kişisel Güvenlik Planı & Şükran Günlüğü (Firestore Senkronize) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "16px" }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>🆘 Kişisel Güvenlik Planım (Web & Mobil Senkron)</h3>
          <div style={{ display: "grid", gap: "8px" }}>
            <input
              className="input"
              value={calm}
              onChange={(e) => setCalm(e.target.value)}
              placeholder="Beni sakinleştiren 3 şey..."
            />
            <input
              className="input"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Arayabileceğim güvendiğim yakınım (Ad)"
            />
            <input
              className="input"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Yakınımın telefon numarası"
            />
            <button type="button" className="btn btn-primary" onClick={saveSafetyPlan}>
              Güvenlik Planını Kaydet
            </button>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>📓 Şükran & Olumlu Düşünce Günlüğü</h3>
          <form onSubmit={addGratitude} style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
            <input
              className="input"
              value={gratitudeInput}
              onChange={(e) => setGratitudeInput(e.target.value)}
              placeholder="Bugün sana iyi gelen küçük bir anı yaz..."
            />
            <button type="submit" className="btn btn-primary">
              Ekle
            </button>
          </form>
          {gratitudeLogs.length === 0 ? (
            <p style={{ fontSize: "12.5px", color: "var(--text-muted)", margin: 0 }}>
              Henüz kayıt yok. Mobilde veya webde eklediğiniz iyi anılar burada senkronize görünür.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "6px", maxHeight: "145px", overflowY: "auto" }}>
              {gratitudeLogs.slice(0, 6).map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    background: "var(--bg-soft)",
                    fontSize: "13px",
                  }}
                >
                  ✨ {item.text}{" "}
                  <span style={{ color: "var(--text-muted)", fontSize: "11px" }}>({item.date})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
