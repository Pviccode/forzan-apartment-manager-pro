// This file creates your app's global authentication system using React context
import { createContext, useState, useEffect, useCallback } from "react";
import { signIn, signOut, getSession, onAuthStateChange } from '../services/authService';

// Creates a React Context called AuthContext with a default value of null
export const AuthContext = createContext(null);

const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!session; // converts session into a boolean

  useEffect(() => {
    // Check for existing login session on app load
    const loadSession = async () => {
      const session = await getSession();
      setSession(session);
      setIsLoading(false);
    };
    loadSession();

    // Listen for auth state changes. 
    // This listens for login, logout, session refresh, etc. so that the UI updates automatically
    const subscription = onAuthStateChange((newSession) => {
        setSession(newSession);
        setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Using useCallback helps keep these function references stable. 
  // For example; without useCallback, React would create a new login function every time useAuth() re-runs.
  // useAuth re-runs whenever the component using it re-renders.
  const login = useCallback(async (email, password) => {
    const result = await signIn(email, password);
    return result;
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setSession(null);
  }, []);

  const value = {
    session,
    isAuthenticated,
    isLoading,
    user: session?.user ?? null,
    login,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export default AuthProvider;