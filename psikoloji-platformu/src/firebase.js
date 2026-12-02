import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCCTFjLZbFugDK3NZ-aL0XNFwjGwjENNog",
  authDomain: "meetpsychology-dd7bf.firebaseapp.com",
  projectId: "meetpsychology-dd7bf",
  storageBucket: "meetpsychology-dd7bf.firebasestorage.app",
  messagingSenderId: "1002599979494",
  appId: "1:1002599979494:web:08b52b0f28da9f34cf9e27"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
