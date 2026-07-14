import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDbeqEqnjMudC3azvRrQ9PN1s7rSWvpc1w",
  authDomain: "crewsync-d246e.firebaseapp.com",
  projectId: "crewsync-d246e",
  storageBucket: "crewsync-d246e.firebasestorage.app",
  messagingSenderId: "624027102544",
  appId: "1:624027102544:web:e1fd8bc6919914035e9055"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);

export default app;