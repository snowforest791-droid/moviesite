// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyD6fcM7GzWnBH0_JzIoULyJ1_ltvcLRVg4",
  authDomain: "moviesite-31660.firebaseapp.com",
  projectId: "moviesite-31660",
  storageBucket: "moviesite-31660.firebasestorage.app",
  messagingSenderId: "11066590714",
  appId: "1:11066590714:web:2ef6cd4f277ff969e05043",
  measurementId: "G-KFR9C90T5L"	
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);