export const API_URL = import.meta.env.VITE_APP_API_URL;

export const clearSession = () => {
  localStorage.removeItem("user"); // profile only; no token is stored client-side any more
};

export const getUser = (): {
  id: number;
  name: string;
  email: string;
  role: number;
} | null => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

// Drop-in replacement for fetch() on protected endpoints
export const authFetch = async (url: string, init: RequestInit = {}) => {
  const res = await fetch(url, { ...init, credentials: "include" });
  if (res.status === 401) {
    clearSession();
    window.location.replace("/");
  }
  return res;
};

export const signOut = async () => {
  await fetch(`${API_URL}/api/auth/signout`, {
    method: "POST",
    credentials: "include",
  }).catch(() => {});
  clearSession();
};
