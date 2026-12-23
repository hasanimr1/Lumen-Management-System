import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Award,
  GraduationCap,
  LogIn,
  UserPlus,
  Moon,
  Sun,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AtSign,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getThemePreset } from '../utils/moduleTheme';
import { normalizeUsername, validateUsername } from '../utils/usernameValidation';
import { AcademyCrest } from '../components/ui/AcademyCrest';
import { Button } from '../components/ui/Button';

const ROLE_OPTIONS = [
  {
    id: 'admin',
    label: 'Admin',
    summary: 'Full access to students, fees, schedules, tests, and exports',
    icon: ShieldCheck,
  },
  {
    id: 'principal',
    label: 'Principal',
    summary: 'Full oversight across batches, billing, faculty pay, and reports',
    icon: Award,
  },
  {
    id: 'teacher',
    label: 'Teacher',
    summary: 'Daily attendance, student directory without fee amounts, and pay history',
    icon: GraduationCap,
  },
];

export function AuthPage() {
  const { academy, preferences, hasUsers, login, signup, checkUsername, toggleDarkMode } =
    useAuth();
  const [mode, setMode] = useState(hasUsers ? 'login' : 'signup');
  const [role, setRole] = useState('principal');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [subjects, setSubjects] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Live username availability state for Sign Up
  const [availability, setAvailability] = useState({
    status: 'idle', // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
    normalized: '',
    message: '',
  });

  useEffect(() => {
    if (!hasUsers) {
      setMode('signup');
    }
  }, [hasUsers]);

  // Live format + server uniqueness check when signing up
  useEffect(() => {
    if (mode !== 'signup') {
      setAvailability({ status: 'idle', normalized: '', message: '' });
      return undefined;
    }

    const rawTrimmed = String(username || '').trim();
    if (!rawTrimmed) {
      setAvailability({ status: 'idle', normalized: '', message: '' });
      return undefined;
    }

    const formatResult = validateUsername(rawTrimmed);
    if (!formatResult.valid) {
      setAvailability({
        status: 'invalid',
        normalized: formatResult.normalized,
        message: formatResult.error,
      });
      return undefined;
    }

    let cancelled = false;
    setAvailability({
      status: 'checking',
      normalized: formatResult.normalized,
      message: 'Checking username availability...',
    });

    const timer = setTimeout(async () => {
      try {
        const res = await checkUsername(formatResult.normalized);
        if (cancelled) return;
        if (!res.valid) {
          setAvailability({
            status: 'invalid',
            normalized: res.normalized || formatResult.normalized,
            message: res.error || 'Invalid username format.',
          });
        } else if (res.available) {
          setAvailability({
            status: 'available',
            normalized: res.normalized || formatResult.normalized,
            message: `@${res.normalized || formatResult.normalized} is available`,
          });
        } else {
          setAvailability({
            status: 'taken',
            normalized: res.normalized || formatResult.normalized,
            message: res.error || 'This username is already taken. Please choose another.',
          });
        }
      } catch {
        if (!cancelled) {
          setAvailability({
            status: 'idle',
            normalized: formatResult.normalized,
            message: '',
          });
        }
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, mode, checkUsername]);

  const isDark = Boolean(preferences?.darkMode);
  const preset = getThemePreset(preferences?.themePreset, isDark);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setConfirmPassword('');
  };

  const passwordsMismatch =
    mode === 'signup' && Boolean(confirmPassword) && password !== confirmPassword;

  const isUsernameBlocked =
    mode === 'signup' &&
    (availability.status === 'invalid' ||
      availability.status === 'taken' ||
      availability.status === 'checking');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'login') {
      const normalized = normalizeUsername(username);
      if (!normalized || !password) {
        setError('Username and password are required.');
        return;
      }
      setSubmitting(true);
      try {
        await login({ username: normalized, password });
      } catch (err) {
        setError(err.message || 'Invalid username or password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Sign up client-side validation (mirrored cleanly on server)
    if (String(name || '').trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    const formatCheck = validateUsername(username);
    if (!formatCheck.valid) {
      setAvailability({
        status: 'invalid',
        normalized: formatCheck.normalized,
        message: formatCheck.error,
      });
      setError(formatCheck.error);
      return;
    }
    if (availability.status === 'taken') {
      setError('This username is already taken. Please choose another.');
      return;
    }
    if (!password.trim() || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await signup({
        name: String(name).trim(),
        username: formatCheck.normalized,
        password,
        confirmPassword,
        role,
        phone: role === 'teacher' ? phone : undefined,
        subjects: role === 'teacher' ? subjects : undefined,
      });
    } catch (err) {
      const msg = err.message || 'Could not create account. Please check your details.';
      setError(msg);
      if (msg.toLowerCase().includes('already taken') || msg.toLowerCase().includes('username')) {
        setAvailability({
          status: 'taken',
          normalized: formatCheck.normalized,
          message: msg,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10"
      style={{
        backgroundColor: preset.canvasBg,
        backgroundImage: preset.ambientStyle,
      }}
    >
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.28)]">
        {/* Left Identity & Role Guide Panel */}
        <section className="lg:col-span-5 bg-slate-50/90 dark:bg-slate-950/65 p-6 sm:p-8 lg:p-9 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-800">
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <AcademyCrest variant="crest" className="h-11 w-auto shrink-0" />
                <div className="min-w-0">
                  <p className="text-base font-display font-bold text-[#061B3F] dark:text-slate-100 leading-tight truncate">
                    {academy?.name || 'Lumen Scholars Academy'}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Lalkurti, Rawalpindi · {academy?.timings || '4:00 PM – 8:00 PM (Mon–Sat)'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-[26px] font-display font-bold text-[#061B3F] dark:text-slate-100 leading-snug tracking-tight [text-wrap:balance]">
                Evening Coaching Management Portal
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Sign in with your unique academy username or create a new staff account—no email address required.
              </p>
            </div>

            <div className="pt-2">
              <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Account Roles
              </p>
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-b border-slate-200/80 dark:border-slate-800">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <div key={opt.id} className="py-3 flex items-start gap-3">
                      <Icon className="w-4 h-4 text-[#0E8F96] dark:text-teal-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-display font-semibold text-[#061B3F] dark:text-slate-100">
                          {opt.label}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {opt.summary}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Usernames are unique across the academy and validated automatically so no two accounts can share the same handle.
          </p>
        </section>

        {/* Right Interactive Auth Panel */}
        <section className="lg:col-span-7 p-6 sm:p-8 lg:p-9 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-display font-bold text-[#061B3F] dark:text-slate-100 tracking-tight">
                {mode === 'login' ? 'Sign in to your account' : 'Create a new account'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {mode === 'login'
                  ? 'Enter your username and password to continue.'
                  : 'Choose a unique username and select your academy role.'}
              </p>
            </div>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Theme'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Theme'}
              className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#061B3F] dark:text-amber-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>
          </div>

          {/* Sign In / Sign Up Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-4 rounded-lg text-xs font-display font-semibold transition-transform whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-4 rounded-lg text-xs font-display font-semibold transition-transform whitespace-nowrap cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Up</span>
            </button>
          </div>

          {!hasUsers && mode === 'signup' && (
            <div className="mb-4 rounded-xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-700/40 px-3.5 py-2.5 text-xs text-teal-900 dark:text-teal-200">
              Create your first Admin, Principal, or Teacher username to set up the academy portal.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-700/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <span className="block text-xs font-display font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Select Role
                  </span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {ROLE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const selected = role === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setRole(opt.id)}
                          aria-pressed={selected}
                          className={`flex flex-col items-center justify-center text-center gap-1.5 min-h-[56px] p-2.5 rounded-xl border transition-transform cursor-pointer ${
                            selected
                              ? 'border-[#0E8F96] bg-teal-50/90 dark:bg-teal-500/20 text-[#061B3F] dark:text-white ring-1 ring-[#0E8F96]'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 ${
                              selected ? 'text-[#0E8F96] dark:text-teal-300' : 'text-slate-400'
                            }`}
                          />
                          <span className="text-xs font-display font-bold whitespace-nowrap">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={role === 'teacher' ? 'e.g., Sir Tariq Mahmood' : 'e.g., Huma Sultan'}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-username"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
              >
                Username
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-username"
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={mode === 'signup' ? 'e.g., huma.sultan' : 'Enter your username'}
                  aria-invalid={
                    mode === 'signup' &&
                    (availability.status === 'invalid' || availability.status === 'taken')
                  }
                  className={`w-full pl-9 pr-3.5 py-2.5 text-sm border rounded-lg focus:outline-none ${
                    mode === 'signup' &&
                    (availability.status === 'invalid' || availability.status === 'taken')
                      ? 'border-rose-400 focus:border-rose-500'
                      : mode === 'signup' && availability.status === 'available'
                        ? 'border-emerald-500 focus:border-emerald-600'
                        : 'border-[#E2E8F0] focus:border-[#0E8F96]'
                  }`}
                />
              </div>

              {mode === 'signup' && (
                <div className="mt-1.5 min-h-[18px] text-xs" aria-live="polite">
                  {availability.status === 'checking' && (
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>{availability.message}</span>
                    </span>
                  )}
                  {availability.status === 'available' && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{availability.message}</span>
                    </span>
                  )}
                  {(availability.status === 'invalid' || availability.status === 'taken') && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{availability.message}</span>
                    </span>
                  )}
                  {availability.status === 'idle' && (
                    <span className="text-slate-500 dark:text-slate-400">
                      3–24 characters · start with a letter · letters, numbers, dots (.) or underscores (_)
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className={mode === 'signup' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : ''}>
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      aria-invalid={passwordsMismatch}
                      className={`w-full pl-3.5 pr-10 py-2.5 text-sm border rounded-lg focus:outline-none ${
                        passwordsMismatch
                          ? 'border-rose-400 focus:border-rose-500'
                          : 'border-[#E2E8F0] focus:border-[#0E8F96]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Passwords do not match.</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {mode === 'signup' && role === 'teacher' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-xs font-display font-medium text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Phone (optional)
                  </label>
                  <input
                    id="auth-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-5128490"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-subjects"
                    className="block text-xs font-display font-medium text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Subjects (optional)
                  </label>
                  <input
                    id="auth-subjects"
                    type="text"
                    value={subjects}
                    onChange={(e) => setSubjects(e.target.value)}
                    placeholder="Physics, Maths"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                  />
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting || isUsernameBlocked || passwordsMismatch}
              className="w-full min-h-[44px]"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
