import { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshUserData(uidParam) {
    const targetUid = uidParam || auth.currentUser?.uid;
    if (!targetUid) return;
    const docSnap = await getDoc(doc(db, "users", targetUid));
    if (docSnap.exists()) {
      setUserData(docSnap.data());
    }
  }

  async function register(email, password, adSoyad, role, uzmanlik = "") {
    const res = await createUserWithEmailAndPassword(auth, email, password);
    const simdi = new Date().toISOString();

    const yeniKullanici = {
      uid: res.user.uid,
      adSoyad,
      email,
      role, // "danisan" | "uzman" | "admin"
      uzmanlik,
      status: role === "uzman" ? "sinav_bekliyor" : "aktif",
      sinavPuani: null,
      kvkkOnaylandi: true,
      acikRizaOnaylandi: true,
      onayTarihi: simdi,
      olusturulmaTarihi: simdi,
    };

    await setDoc(doc(db, "users", res.user.uid), yeniKullanici);
    setUserData(yeniKullanici);
    return res;
  }

  async function loginWithGoogle(role = "danisan", uzmanlik = "") {
    const provider = new GoogleAuthProvider();
    const res = await signInWithPopup(auth, provider);
    const userRef = doc(db, "users", res.user.uid);
    const docSnap = await getDoc(userRef);

    if (!docSnap.exists()) {
      const simdi = new Date().toISOString();
      const yeniKullanici = {
        uid: res.user.uid,
        adSoyad: res.user.displayName || "İsimsiz Kullanıcı",
        email: res.user.email,
        role,
        uzmanlik,
        status: role === "uzman" ? "sinav_bekliyor" : "aktif",
        sinavPuani: null,
        kvkkOnaylandi: true,
        acikRizaOnaylandi: true,
        onayTarihi: simdi,
        olusturulmaTarihi: simdi,
      };
      await setDoc(userRef, yeniKullanici);
      setUserData(yeniKullanici);
    } else {
      setUserData(docSnap.data());
    }
    return res;
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function logout() {
    return signOut(auth);
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await refreshUserData(currentUser.uid);
      } else {
        setUserData(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, userData, register, login, loginWithGoogle, logout, refreshUserData }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
