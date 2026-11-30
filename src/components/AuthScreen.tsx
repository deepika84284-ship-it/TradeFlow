import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import { useAuth } from '../context/AuthContext';
import {
  createRecaptchaVerifier,
  loginWithEmail,
  loginWithGoogle,
  resendVerificationEmail,
  resetPassword,
  sendPhoneOtp,
  signupWithEmail,
  verifyPhoneOtp,
} from '../services/authService';
import { UserProfile } from '../types/tradeflow';
import { TradeFlowMark } from './TradeFlowLogo';

export type AuthMode = 'login' | 'signup' | 'phone' | 'forgot';

interface AuthScreenProps {
  initialMode?: AuthMode;
  redirectNotice?: string | null;
  onAuthSuccess: () => void;
  onBackToLanding: () => void;
  onShowToast: (message: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'login',
  redirectNotice = null,
  onAuthSuccess,
  onBackToLanding,
  onShowToast,
}) => {
  const { setUserProfile, refreshEmailVerification } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);

  // Common UI states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Signup fields
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  // Phone OTP fields
  const [otpPhone, setOtpPhone] = useState('');
  const [otpFullName, setOtpFullName] = useState('');
  const [otpCompany, setOtpCompany] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  // Forgot password field
  const [resetEmail, setResetEmail] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [mode]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!loginEmail.trim() || !loginEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!loginPassword) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { profile } = await loginWithEmail(loginEmail, loginPassword, rememberMe);
      if (profile) setUserProfile(profile as UserProfile);
      onShowToast('Signed in to TradeFlow workspace.');
      onAuthSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = signupEmail.trim();
    const trimmedPhone = phoneNumber.trim();
    const trimmedCompany = companyName.trim();

    if (!trimmedName) {
      setErrorMsg('Full Name is required.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid Email Address.');
      return;
    }
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Please enter a valid Phone Number.');
      return;
    }
    if (!trimmedCompany) {
      setErrorMsg('Company Name is required.');
      return;
    }
    if (signupPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (signupPassword !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { profile, verificationEmailSent } = await signupWithEmail({
        fullName: trimmedName,
        email: trimmedEmail,
        phoneNumber: trimmedPhone,
        password: signupPassword,
        companyName: trimmedCompany,
        rememberMe,
      });
      if (profile) setUserProfile(profile as UserProfile);
      setVerificationPendingEmail(trimmedEmail);
      setSuccessMsg(
        verificationEmailSent
          ? `Account created! Verification link sent to ${trimmedEmail}.`
          : 'Account created and synced with TradeFlow.'
      );
      onShowToast('Welcome to TradeFlow! Your account is ready.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Signup failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      const { profile } = await loginWithGoogle(rememberMe);
      if (profile) setUserProfile(profile as UserProfile);
      onShowToast('Signed in with Google.');
      onAuthSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google Sign-In failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const formatted = otpPhone.trim();
    if (!formatted || !formatted.startsWith('+') || formatted.replace(/\D/g, '').length < 8) {
      setErrorMsg('Enter your phone number in international format, e.g. +919876543210.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore old verifier cleanup error
        }
        recaptchaRef.current = null;
      }
      const verifier = createRecaptchaVerifier('recaptcha-container', 'invisible');
      recaptchaRef.current = verifier;
      const result = await sendPhoneOtp(formatted, verifier, rememberMe);
      setConfirmationResult(result);
      setSuccessMsg(`OTP verification code sent to ${formatted}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (otpCode.trim().length < 4) {
      setErrorMsg('Please enter the 6-digit OTP code.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { profile } = await verifyPhoneOtp(confirmationResult, otpCode, {
        fullName: otpFullName,
        phoneNumber: otpPhone,
        companyName: otpCompany,
      });
      if (profile) setUserProfile(profile as UserProfile);
      onShowToast('Phone verified! Signed in to TradeFlow.');
      onAuthSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Invalid OTP code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!resetEmail.trim() || !resetEmail.includes('@')) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword(resetEmail);
      setSuccessMsg(
        `Password reset email sent to ${resetEmail.trim()}. Check your inbox and spam folder.`
      );
      onShowToast('Password reset email sent.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not send password reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await resendVerificationEmail();
      setSuccessMsg(`Verification email re-sent to ${verificationPendingEmail}.`);
      onShowToast('Verification email sent.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not resend verification email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const verified = await refreshEmailVerification();
      if (verified) {
        onShowToast('Email verified! Entering TradeFlow workspace.');
        onAuthSuccess();
      } else {
        setErrorMsg('Email is not verified yet. Click the link in your inbox, then check again.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to refresh verification status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-outline-variant/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToLanding}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-on-surface cursor-pointer"
          >
            <TradeFlowMark size="sm" />
            <span>TradeFlow</span>
          </button>

          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl rounded-2xl bg-surface-container-lowest border border-outline-variant/40 shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Enterprise Panel */}
          <div className="hidden lg:flex lg:col-span-5 bg-primary-container text-on-primary p-8 flex-col justify-between gap-8">
            <div className="flex flex-col gap-4">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary-fixed">
                <ShieldCheck className="w-4 h-4" />
                Zero-Trust Workspace Access
              </span>
              <h1 className="font-display text-3xl font-bold leading-tight">
                Secure Operations Command Center
              </h1>
              <p className="text-sm text-primary-fixed-dim leading-relaxed">
                Authenticate with Firebase Identity and access real-time inventory, customer
                accounts, fulfillment pipelines, and commercial invoices protected by role-based
                permissions.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {[
                { title: 'Admin, Manager & Staff RBAC', desc: 'Verified on FastAPI backend per request' },
                { title: 'Multi-Method Auth', desc: 'Email, Google OAuth, and Phone OTP' },
                { title: 'MongoDB Profile Sync', desc: 'Instant company & team role synchronization' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex items-start gap-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-secondary-fixed shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-on-primary">{item.title}</span>
                    <span className="text-[11px] text-primary-fixed-dim">{item.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-5">
            {redirectNotice && (
              <div className="rounded-lg bg-secondary-fixed/50 border border-secondary/30 px-3.5 py-2.5 text-xs font-medium text-on-secondary-fixed flex items-center gap-2">
                <Lock className="w-4 h-4 text-secondary shrink-0" />
                <span>{redirectNotice}</span>
              </div>
            )}

            {/* Mode Switcher Tabs (Login / Signup / Phone OTP) */}
            {!verificationPendingEmail && (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/30">
                {[
                  { id: 'login' as AuthMode, label: 'Sign In' },
                  { id: 'signup' as AuthMode, label: 'Create Account' },
                  { id: 'phone' as AuthMode, label: 'Phone OTP' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      mode === tab.id
                        ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* Status Banners */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg bg-error-container border border-error/30 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-on-error-container flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-900 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Post-Signup Email Verification Step */}
            {verificationPendingEmail ? (
              <div className="flex flex-col gap-4 py-2">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-xl font-bold text-on-surface">
                    Verify your email address
                  </h2>
                  <p className="text-sm text-on-surface-variant">
                    We sent a verification link to{' '}
                    <span className="font-semibold text-on-surface">{verificationPendingEmail}</span>.
                    You can verify now or proceed to your TradeFlow workspace.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleCheckVerified}
                    className="h-10 px-4 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>I&apos;ve Verified — Enter Workspace</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleResendVerification}
                    className="h-10 px-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Resend Email
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onAuthSuccess}
                  className="text-xs font-medium text-secondary hover:underline self-start cursor-pointer"
                >
                  Continue to Dashboard anyway →
                </button>
              </div>
            ) : (
              <>
                {/* 1. EMAIL LOGIN FORM */}
                {mode === 'login' && (
                  <form onSubmit={handleEmailLogin} className="flex flex-col gap-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-on-surface">
                        Sign in to TradeFlow
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Enter your credentials to access your operations dashboard.
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="login-email" className="text-xs font-medium text-on-surface-variant">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="login-password" className="text-xs font-medium text-on-surface-variant">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setResetEmail(loginEmail);
                            setMode('forgot');
                          }}
                          className="text-xs font-medium text-secondary hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full h-10 pl-9 pr-10 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-outline-variant text-secondary focus:ring-secondary"
                      />
                      <span>Remember me on this device</span>
                    </label>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Sign In</span>
                    </button>
                  </form>
                )}

                {/* 2. EMAIL SIGNUP FORM */}
                {mode === 'signup' && (
                  <form onSubmit={handleEmailSignup} className="flex flex-col gap-3.5">
                    <div>
                      <h2 className="font-display text-xl font-bold text-on-surface">
                        Create your TradeFlow account
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Register your team workspace. Email verification is sent automatically.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="signup-name" className="text-xs font-medium text-on-surface-variant">
                          Full Name
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-name"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Sarah Jenkins"
                            className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label htmlFor="signup-company" className="text-xs font-medium text-on-surface-variant">
                          Company Name
                        </label>
                        <div className="relative">
                          <Building2 className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-company"
                            type="text"
                            required
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="Meridian Logistics"
                            className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="signup-email" className="text-xs font-medium text-on-surface-variant">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={signupEmail}
                            onChange={(e) => setSignupEmail(e.target.value)}
                            placeholder="sarah@company.com"
                            className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label htmlFor="signup-phone" className="text-xs font-medium text-on-surface-variant">
                          Phone Number
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-phone"
                            type="tel"
                            required
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="signup-password" className="text-xs font-medium text-on-surface-variant">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label htmlFor="signup-confirm-password" className="text-xs font-medium text-on-surface-variant">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-confirm-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repeat password"
                            className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-outline-variant text-secondary focus:ring-secondary"
                        />
                        <span>Remember me</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="text-xs text-on-surface-variant hover:text-on-surface cursor-pointer"
                      >
                        {showPassword ? 'Hide passwords' : 'Show passwords'}
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Create Account</span>
                    </button>
                  </form>
                )}

                {/* 3. PHONE OTP LOGIN FORM */}
                {mode === 'phone' && (
                  <div className="flex flex-col gap-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-on-surface">
                        Phone Number OTP Login
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Verify via SMS one-time passcode using Firebase Phone Auth.
                      </p>
                    </div>

                    {!confirmationResult ? (
                      <form onSubmit={handleSendOtp} className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                          <label htmlFor="otp-phone" className="text-xs font-medium text-on-surface-variant">
                            Phone Number (with country code)
                          </label>
                          <div className="relative">
                            <Smartphone className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              id="otp-phone"
                              type="tel"
                              required
                              value={otpPhone}
                              onChange={(e) => setOtpPhone(e.target.value)}
                              placeholder="+919876543210"
                              className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex flex-col gap-1">
                            <label htmlFor="otp-name" className="text-xs font-medium text-on-surface-variant">
                              Full Name (Optional)
                            </label>
                            <input
                              id="otp-name"
                              type="text"
                              value={otpFullName}
                              onChange={(e) => setOtpFullName(e.target.value)}
                              placeholder="Jordan Lee"
                              className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label htmlFor="otp-company" className="text-xs font-medium text-on-surface-variant">
                              Company Name (Optional)
                            </label>
                            <input
                              id="otp-company"
                              type="text"
                              value={otpCompany}
                              onChange={(e) => setOtpCompany(e.target.value)}
                              placeholder="Apex Trade"
                              className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                          <span>Send OTP Code</span>
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                          <label htmlFor="otp-code" className="text-xs font-medium text-on-surface-variant">
                            Enter 6-digit OTP sent to {otpPhone}
                          </label>
                          <div className="relative">
                            <KeyRound className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              id="otp-code"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              value={otpCode}
                              onChange={(e) => setOtpCode(e.target.value)}
                              placeholder="123456"
                              className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono tracking-widest text-on-surface focus:outline-none focus:border-secondary"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex-1 h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                          >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>Verify & Sign In</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmationResult(null);
                              setOtpCode('');
                            }}
                            className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs font-medium text-on-surface hover:bg-surface-container cursor-pointer"
                          >
                            Change Number
                          </button>
                        </div>
                      </form>
                    )}

                    <div id="recaptcha-container" />
                  </div>
                )}

                {/* 4. FORGOT PASSWORD FORM */}
                {mode === 'forgot' && (
                  <form onSubmit={handleForgotPassword} className="flex flex-col gap-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-on-surface">
                        Reset your password
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Enter your registered email and we&apos;ll send a Firebase password reset link.
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="reset-email" className="text-xs font-medium text-on-surface-variant">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="reset-email"
                          type="email"
                          required
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="flex-1 h-10 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Send Reset Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="h-10 px-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs font-medium text-on-surface hover:bg-surface-container cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                    </div>
                  </form>
                )}

                {/* GOOGLE SIGN-IN DIVIDER */}
                {mode !== 'forgot' && (
                  <>
                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-outline-variant/40" />
                      <span className="shrink mx-3 text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                        Or continue with
                      </span>
                      <div className="flex-grow border-t border-outline-variant/40" />
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleSignIn}
                      className="h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/60 text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
