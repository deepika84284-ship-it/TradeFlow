import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth } from "../firebase";
import { apiRequest } from "./api";

/**
 * Map Firebase Authentication error codes to user-friendly messages.
 */
export function getReadableAuthError(error) {
  const code = error?.code || "";
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email address already exists.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password must be at least 6 characters long.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Invalid email or password. Please check your credentials.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact your administrator.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment before trying again.";
    case "auth/popup-closed-by-user":
      return "Google sign-in window was closed before finishing.";
    case "auth/popup-blocked":
      return "Popup was blocked by your browser. Please allow popups for this site.";
    case "auth/cancelled-popup-request":
      return "Sign-in request was cancelled.";
    case "auth/invalid-phone-number":
      return "Enter a valid phone number with country code (e.g. +919876543210).";
    case "auth/missing-phone-number":
      return "Please enter your phone number.";
    case "auth/invalid-verification-code":
      return "Invalid OTP verification code. Please check and try again.";
    case "auth/code-expired":
      return "The OTP code has expired. Please request a new code.";
    case "auth/billing-not-enabled":
      return "Phone OTP requires Firebase billing or configured test phone numbers in Firebase Console.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled in Firebase Authentication Console.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Console settings.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection and try again.";
    default:
      return error?.message || "Authentication failed. Please try again.";
  }
}

/**
 * Persist session locally (Remember Me) or for current browser session only.
 */
export async function applySessionPersistence(rememberMe = true) {
  const persistence = rememberMe
    ? browserLocalPersistence
    : browserSessionPersistence;
  await setPersistence(auth, persistence);
}

/**
 * Sync authenticated Firebase user profile with FastAPI + MongoDB.
 */
export async function syncUserProfile(profileData = {}) {
  return apiRequest("/auth/sync", {
    method: "POST",
    body: JSON.stringify(profileData),
  });
}

/**
 * Fetch current authenticated user's profile and role from FastAPI.
 */
export async function fetchCurrentUserProfile() {
  return apiRequest("/auth/me");
}

/**
 * Register a new user with Email & Password, send email verification,
 * and save full profile metadata in MongoDB via FastAPI.
 */
export async function signupWithEmail({
  fullName,
  email,
  phoneNumber,
  password,
  companyName,
  rememberMe = true,
}) {
  try {
    await applySessionPersistence(rememberMe);
    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    const user = credential.user;

    if (fullName?.trim()) {
      await updateProfile(user, { displayName: fullName.trim() });
    }

    let verificationEmailSent = false;
    try {
      await sendEmailVerification(user);
      verificationEmailSent = true;
    } catch (verifyErr) {
      console.warn("Email verification send skipped:", verifyErr?.message);
    }

    // Force fresh token so backend sees updated claims
    await user.getIdToken(true);

    const profile = await syncUserProfile({
      full_name: fullName.trim(),
      email: email.trim(),
      phone_number: phoneNumber.trim(),
      company_name: companyName.trim(),
      auth_provider: "password",
      email_verified: user.emailVerified,
    });

    return { user, profile, verificationEmailSent };
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Sign in using Email & Password with Remember Me persistence.
 */
export async function loginWithEmail(email, password, rememberMe = true) {
  try {
    await applySessionPersistence(rememberMe);
    const credential = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    const user = credential.user;

    const profile = await syncUserProfile({
      full_name: user.displayName || undefined,
      email: user.email || email.trim(),
      auth_provider: "password",
      email_verified: user.emailVerified,
    });

    return { user, profile };
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Sign in with Google OAuth popup.
 */
export async function loginWithGoogle(rememberMe = true) {
  try {
    await applySessionPersistence(rememberMe);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    const credential = await signInWithPopup(auth, provider);
    const user = credential.user;

    const profile = await syncUserProfile({
      full_name: user.displayName || "Google User",
      email: user.email || undefined,
      phone_number: user.phoneNumber || undefined,
      auth_provider: "google",
      email_verified: user.emailVerified,
    });

    return { user, profile };
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Create a Firebase RecaptchaVerifier instance bound to a DOM container.
 */
export function createRecaptchaVerifier(
  containerId = "recaptcha-container",
  size = "invisible"
) {
  return new RecaptchaVerifier(auth, containerId, { size });
}

/**
 * Send Phone OTP verification code using Firebase Phone Auth.
 */
export async function sendPhoneOtp(
  phoneNumber,
  recaptchaVerifier,
  rememberMe = true
) {
  try {
    await applySessionPersistence(rememberMe);
    const formatted = phoneNumber.trim();
    return await signInWithPhoneNumber(auth, formatted, recaptchaVerifier);
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Confirm Phone OTP code and sync user profile in MongoDB.
 */
export async function verifyPhoneOtp(
  confirmationResult,
  otpCode,
  extraProfile = {}
) {
  try {
    const credential = await confirmationResult.confirm(otpCode.trim());
    const user = credential.user;

    if (extraProfile.fullName?.trim() && !user.displayName) {
      await updateProfile(user, { displayName: extraProfile.fullName.trim() });
    }

    const profile = await syncUserProfile({
      full_name:
        extraProfile.fullName?.trim() || user.displayName || "Phone User",
      phone_number: user.phoneNumber || extraProfile.phoneNumber || undefined,
      company_name: extraProfile.companyName?.trim() || undefined,
      auth_provider: "phone",
      email_verified: user.emailVerified,
    });

    return { user, profile };
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Send password reset email via Firebase Authentication.
 */
export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { sent: true };
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Resend Firebase email verification link to the current user.
 */
export async function resendVerificationEmail() {
  if (!auth.currentUser) {
    throw new Error("No authenticated user found.");
  }
  try {
    await sendEmailVerification(auth.currentUser);
    return { sent: true };
  } catch (error) {
    throw new Error(getReadableAuthError(error));
  }
}

/**
 * Reload current Firebase user state (e.g. after clicking verification link)
 * and sync updated verification status with FastAPI.
 */
export async function refreshVerificationStatus() {
  if (!auth.currentUser) {
    return null;
  }
  await reload(auth.currentUser);
  await auth.currentUser.getIdToken(true);
  const profile = await syncUserProfile({
    email_verified: auth.currentUser.emailVerified,
  });
  return { user: auth.currentUser, profile };
}

/**
 * Sign out from Firebase Authentication.
 */
export async function logout() {
  await signOut(auth);
}

/**
 * Subscribe to Firebase Authentication state changes.
 */
export function subscribeToAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Fetch team users (Admin / Manager only).
 */
export async function getTeamUsers() {
  return apiRequest("/auth/users");
}

/**
 * Update a user's role in MongoDB (Admin only).
 */
export async function updateUserRole(userId, role) {
  return apiRequest(`/auth/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}
