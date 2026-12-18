
// lib/firebase.ts

import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyASb3gqJlOx0lOI5x5yMHHWjxwkPtaNWNw",
  authDomain: "hardcore-fitness-2f9eb.firebaseapp.com",
  projectId: "hardcore-fitness-2f9eb",
  storageBucket: "hardcore-fitness-2f9eb.firebasestorage.app",
  messagingSenderId: "1097152796755",
  appId: "1:1097152796755:web:3a3c0d81448d67e1350ea6",
  measurementId: "G-R9Z2WPRKF3"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

export { db, auth, storage };
