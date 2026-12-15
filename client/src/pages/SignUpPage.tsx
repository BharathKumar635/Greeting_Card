import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { registerApi } from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function evaluatePasswordStrength(password: string) {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;
  let label = 'Weak';
  let colorClass = 'bg-rose-500';
  let textClass = 'text-rose-300';

  if (score >= 5) {
    label = 'Strong';
    colorClass = 'bg-emerald-500';
    textClass = 'text-emerald-300';
  } else if (score === 4) {
    label = 'Good';
    colorClass = 'bg-teal-400';
    textClass = 'text-teal-300';
  } else if (score === 3) {
    label = 'Fair';
    colorClass = 'bg-amber-400';
    textClass = 'text-amber-300';
  }

  return { checks, score, label, colorClass, textClass };
}

export function SignUpPage() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(password);

  const validateInputs = (): string | null => {
    if (name.trim().length < 2) {
      return 'Name must be at least 2 characters.';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!strength.checks.minLength) {
      return 'Password must be at least 8 characters long.';
    }
    if (
      !strength.checks.hasUpper ||
      !strength.checks.hasLower ||
      !strength.checks.hasNumber
    ) {
      return 'Password must include uppercase, lowercase, and a number.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setSuccessMessage(null);

    const validationError = validateInputs();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerApi({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      setSuccessMessage(result.message);
      window.setTimeout(() => {
        navigate('/login?registered=1', { replace: true });
      }, 900);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create account. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6">
          <h1 className="text-3xl font-black tracking-tight text-white">
            Create Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Sign up in seconds and join the Greeting Card table.
          </p>
        </div>

        {successMessage && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{successMessage} Redirecting to Sign In...</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="signup-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Name
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-3 pr-4 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-3 pr-4 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower & number"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-3 pr-11 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {password.length > 0 && (
              <div className="mt-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Password strength</span>
                  <span className={`font-bold ${strength.textClass}`}>
                    {strength.label}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <div
                      key={level}
                      className={`h-1.5 rounded-full transition-colors ${
                        strength.score >= level
                          ? strength.colorClass
                          : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-slate-400">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      strength.checks.minLength ? 'text-emerald-300' : ''
                    }`}
                  >
                    <Check className="h-3 w-3" /> 8+ characters
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      strength.checks.hasUpper ? 'text-emerald-300' : ''
                    }`}
                  >
                    <Check className="h-3 w-3" /> Uppercase letter
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      strength.checks.hasLower ? 'text-emerald-300' : ''
                    }`}
                  >
                    <Check className="h-3 w-3" /> Lowercase letter
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      strength.checks.hasNumber ? 'text-emerald-300' : ''
                    }`}
                  >
                    <Check className="h-3 w-3" /> Number
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || Boolean(successMessage)}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-6 py-3.5 text-sm font-black tracking-wide text-slate-950 uppercase shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating Account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Create Account
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-bold text-amber-300 transition hover:text-amber-200"
          >
            Sign In.
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
