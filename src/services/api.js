import { auth } from "../firebase";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? "/api" : "http://127.0.0.1:8000")
).replace(/\/+$/, "");

export async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  try {
    if (typeof auth.authStateReady === "function") {
      await auth.authStateReady();
    }

    const token = auth.currentUser
      ? await auth.currentUser.getIdToken()
      : null;

    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.detail || `Request failed (${response.status})`);
    }

    return data;
  } catch (error) {
    if (error instanceof TypeError && /fetch/i.test(error.message)) {
      const networkError = new Error(
        `Unable to reach TradeFlow backend at ${API_BASE_URL}. Please ensure the FastAPI server is running.`
      );
      console.error("API Network Error:", url, error.message);
      throw networkError;
    }
    console.error("API Error:", url, error.message);
    throw error;
  }
}
