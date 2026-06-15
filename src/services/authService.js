// This file creates a clean, reusable authentication service using Supabase Auth.
// It wraps Supabase's built-in authentication methods for easier use across your app.
import { supabase } from "./supabase";

// This creates a reusable login function
export const signIn = async (email, password) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) return { success: false, error: error.message };
  return { success: true, session: data.session, data };
};

// This creates a reusable logout function. It logs the user out and clears the active auth session
export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return { success: false, error: error.message };
  return { success: true }
};

// This function retrieves the current active (logged-in) session. 
// This is useful in checking if a user is logged in or not (e.g. on app load)
export const getSession = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
};

// This function sets up a real-time auth listener. 
// It runs whenever auth state changes (login, logout, token refresh, session restore, etc.)
export const onAuthStateChange = (callback) => {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    (_event, session) => callback(session)
  );
  return subscription;
};

// Notes:
// *The auth state refers to the current authentication status of a user in your app at any given moment.
// *In Supabase, this auth state is represented by a session object if the user is logged in and null if the user is not logged in.
