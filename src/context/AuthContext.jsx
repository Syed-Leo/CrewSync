import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { onAuthStateChanged } from "firebase/auth";

import { auth } from "../services/firebase/auth";

import {
  loginUser,
  signupUser,
  logoutUser,
} from "../services/firebase/authService";

import {
  getUserDocument,
} from "../services/firebase/userService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

  const [firebaseUser, setFirebaseUser] = useState(null);
  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {

        try {

          if (currentUser) {

            const profile =
              await getUserDocument(currentUser.uid);

            setFirebaseUser(currentUser);
            setUser(profile);

          } else {

            setFirebaseUser(null);
            setUser(null);

          }

        } finally {

          setLoading(false);
          setInitialized(true);

        }

      }
    );

    return unsubscribe;

  }, []);

  async function signup(data) {

    setLoading(true);

    try {

      await signupUser(data);

    } finally {

      setLoading(false);

    }

  }

    async function login(email, password) {
        setLoading(true);

        try {
            await loginUser(email, password);
            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error.message,
            };
        } finally {
            setLoading(false);
        }
    }

  async function logout() {
    setLoading(true);

    try {
        await logoutUser();
    } finally {
        setFirebaseUser(null);
        setUser(null);
        setLoading(false);
    }
}

  async function refreshProfile() {

    if (!auth.currentUser) return;

    const profile =
      await getUserDocument(auth.currentUser.uid);

    setUser(profile);

  }

  const value = {

    firebaseUser,

    user,

    loading,

    initialized,

    signup,

    login,

    logout,

    refreshProfile,

  };

  return (

    <AuthContext.Provider value={value}>

      {children}

    </AuthContext.Provider>

  );

}

export function useAuth() {
  return useContext(AuthContext);
}