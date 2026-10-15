// @ts-nocheck
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from './Toast.js';
import { X, Lock, Mail, User as UserIcon, Shield, Sparkles, ArrowRight, Eye, EyeOff, Phone, CheckCircle2 } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, initialMode = 'login' }) => {
  const [authMethod, setAuthMethod] = useState<'email' | 'google' | 'phone'>('email');
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  
  // Email state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Phone state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  
  // Google state
  const [googleEmailInput, setGoogleEmailInput] = useState('');
  const [googleNameInput, setGoogleNameInput] = useState('');

  const [loading, setLoading] = useState(false);

  const { login, register, loginWithGoogle, loginWithPhone } = useAuth();
  const { showToast } = useToast();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (authMethod === 'email') {
      if (mode === 'login') {
        const res = await login(email, password);
        if (res.success) {
          showToast('success', 'Welcome back!', 'Successfully signed into Masti Bash. Your data is synced.');
          onClose();
        } else {
          showToast('error', 'Login Failed', res.error || 'Invalid email or password.');
        }
      } else {
        const res = await register(name, email, password);
        if (res.success) {
          showToast('success', 'Account Created!', 'Welcome to Masti Bash Cloud Media.');
          onClose();
        } else {
          showToast('error', 'Registration Failed', res.error || 'Could not create account.');
        }
      }
    } else if (authMethod === 'phone') {
      if (!phoneNumber.trim()) {
        showToast('error', 'Required', 'Please enter your phone number');
        setLoading(false);
        return;
      }
      const res = await loginWithPhone(phoneNumber, otpCode, name);
      if (res.success) {
        showToast('success', 'Phone Verified!', 'Logged into Masti Bash. All your uploaded media is securely synced.');
        onClose();
      } else {
        showToast('error', 'Phone Login Failed', res.error || 'Could not verify phone number.');
      }
    } else if (authMethod === 'google') {
      const emailToUse = googleEmailInput.trim() || 'rajkalikumar8789@gmail.com';
      const nameToUse = googleNameInput.trim() || 'Rajkali Kumar';
      const res = await loginWithGoogle(emailToUse, nameToUse);
      if (res.success) {
        showToast('success', 'Google Connected!', `Signed in as ${emailToUse}. All data is saved permanently.`);
        onClose();
      } else {
        showToast('error', 'Google Sign-In Failed', res.error || 'Could not sign in with Google.');
      }
    }

    setLoading(false);
  };

  const handleQuickGoogleOneClick = async () => {
    setLoading(true);
    const res = await loginWithGoogle('rajkalikumar8789@gmail.com', 'Rajkali Kumar');
    if (res.success) {
      showToast('success', 'Google One-Tap Signed In!', 'Logged in as rajkalikumar8789@gmail.com with instant cloud sync.');
      onClose();
    } else {
      showToast('error', 'Google Sign In Failed', res.error);
    }
    setLoading(false);
  };

  const handleQuickDemoLogin = async (demoEmail: string, demoPass: string, roleName: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setLoading(true);
    const res = await login(demoEmail, demoPass);
    if (res.success) {
      showToast('success', `Signed in as ${roleName}`, 'Session authenticated.');
      onClose();
    } else {
      showToast('error', 'Sign In Failed', res.error);
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/25 mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Masti Bash Authentication
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Log out karne ke baad dobara login karne par sara data safe aur real-time rahega.
          </p>
        </div>

        {/* Quick Admin 1-Click Login Card */}
        <div className="mb-5 p-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-indigo-500/10 border border-amber-500/40 text-left">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Super Admin Login</span>
            </span>
            <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500 text-slate-950 uppercase">
              1-Click
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              const res = await loginWithGoogle('rajkalikumar8789@gmail.com', 'Raj Kali Kumar');
              if (res.success) {
                showToast('success', 'Admin Logged In', 'Signed in as Raj Kali Kumar (Super Admin)');
                onClose();
              } else {
                showToast('error', 'Login Failed', res.error);
              }
              setLoading(false);
            }}
            disabled={loading}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <div className="text-left">
              <div>Raj Kali Kumar (Admin)</div>
              <div className="text-[10px] font-mono opacity-80">rajkalikumar8789@gmail.com</div>
            </div>
            <div className="flex items-center gap-1 bg-slate-950/20 px-2 py-1 rounded-lg text-[10px] font-bold">
              <span>Login as Admin</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </button>
        </div>

        {/* Auth Method Tabs: Email / Google / Phone */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800/80 mb-5">
          <button
            type="button"
            onClick={() => setAuthMethod('email')}
            className={`py-2 px-1 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              authMethod === 'email'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email</span>
          </button>
          
          <button
            type="button"
            onClick={() => setAuthMethod('google')}
            className={`py-2 px-1 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              authMethod === 'google'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={() => setAuthMethod('phone')}
            className={`py-2 px-1 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              authMethod === 'phone'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Phone</span>
          </button>
        </div>

        {/* 1. EMAIL & PASSWORD AUTH */}
        {authMethod === 'email' && (
          <div>
            <div className="flex p-1 bg-slate-950 rounded-xl border border-slate-800/80 mb-4">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-slate-800 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In (Existing)
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-slate-800 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Register (New)
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rajkali Kumar"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="rajkalikumar8789@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-3 py-3 px-4 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{mode === 'login' ? 'Sign In with Email' : 'Create Permanent Account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* 2. GOOGLE AUTHENTICATION */}
        {authMethod === 'google' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-3">
              <div className="w-10 h-10 mx-auto rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-white">
                <svg className="w-5 h-5 text-indigo-400" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Instant Google Account Sync</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sign in with your Google account. Your media files will stay attached permanently.
                </p>
              </div>

              <button
                type="button"
                onClick={handleQuickGoogleOneClick}
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-all"
              >
                <span>Continue as rajkalikumar8789@gmail.com</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </button>
            </div>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="flex-shrink mx-2 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Or use other Google Email</span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Google Email</label>
                <input
                  type="email"
                  required
                  placeholder="your-google-email@gmail.com"
                  value={googleEmailInput}
                  onChange={(e) => setGoogleEmailInput(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl shadow transition-all"
              >
                Sign In with Google
              </button>
            </form>
          </div>
        )}

        {/* 3. PHONE NUMBER AUTHENTICATION */}
        {authMethod === 'phone' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Mobile Phone Number</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-slate-400 font-mono text-xs border-r border-slate-700 pr-2">
                  <Phone className="w-3.5 h-3.5 text-indigo-400" />
                  <span>+91</span>
                </div>
                <input
                  type="tel"
                  required
                  placeholder="98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full pl-20 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-slate-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-300">OTP Code</label>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(true);
                    setOtpCode('7890');
                    showToast('info', 'OTP Generated', 'Auto-filled test OTP: 7890');
                  }}
                  className="text-[11px] text-indigo-400 hover:underline font-semibold"
                >
                  {otpSent ? 'Resend OTP' : 'Send OTP'}
                </button>
              </div>
              <input
                type="text"
                placeholder="Enter 4-digit OTP (e.g. 7890)"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-slate-100 font-mono text-center tracking-widest placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-semibold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Verify & Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Quick Demo Credentials */}
        <div className="mt-6 pt-4 border-t border-slate-800/80">
          <p className="text-[10px] font-semibold tracking-wider uppercase text-slate-500 text-center mb-2.5">
            Quick 1-Click Access Roles
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemoLogin('admin@mastibash.io', 'admin123', 'Super Admin')}
              className="flex items-center justify-center gap-2 p-2 rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-indigo-500/50 text-slate-200 text-xs font-medium transition-all group"
            >
              <Shield className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
              <span>Admin Account</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemoLogin('creator@mastibash.io', 'creator123', 'Demo Creator')}
              className="flex items-center justify-center gap-2 p-2 rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/50 text-slate-200 text-xs font-medium transition-all group"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
              <span>Creator Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
