import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  MailWarning,
  Send,
  User,
  UserPlus,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import {
  ApiRequestError,
  registerApi,
  resendVerificationApi,
} from '../services/api';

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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [initialEmailSent, setInitialEmailSent] = useState(false);
  const [deliveryStatusMessage, setDeliveryStatusMessage] = useState<string | null>(null);
  const [deliveryErrorMessage, setDeliveryErrorMessage] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const strength = evaluatePasswordStrength(password);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const validateInputs = (): string | null => {
    if (name.trim().length < 2) {
      return 'Full name must be at least 2 characters.';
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
    if (password !== confirmPassword) {
      return 'Password and Confirm Password do not match.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);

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
        confirmPassword,
      });

      setPendingEmail(result.user.email);
      setInitialEmailSent(result.emailSent);
      setDeliveryStatusMessage(
        result.emailSent ? 'Verification email sent successfully.' : null
      );
      setDeliveryErrorMessage(null);
      setCooldownSeconds(result.emailSent ? 60 : 0);
    } catch (err) {
      if (
        err instanceof ApiRequestError &&
        err.code === 'EMAIL_DELIVERY_FAILED' &&
        err.details?.canResend &&
        typeof err.details?.email === 'string'
      ) {
        // Account created unverified, but the mail provider rejected or failed delivery:
        // Do NOT display a success message; surface the exact error and allow Resend!
        setPendingEmail(err.details.email);
        setInitialEmailSent(false);
        setDeliveryStatusMessage(null);
        setDeliveryErrorMessage(err.message);
        setCooldownSeconds(0);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to create account. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingEmail || cooldownSeconds > 0 || isResending) return;
    setDeliveryStatusMessage(null);
    setDeliveryErrorMessage(null);
    setIsResending(true);
    try {
      const res = await resendVerificationApi(pendingEmail);
      if (res.emailSent) {
        setInitialEmailSent(true);
        setDeliveryStatusMessage('Verification email sent successfully.');
        setCooldownSeconds(60);
      } else {
        setDeliveryStatusMessage(res.message);
      }
    } catch (err) {
      setDeliveryErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to resend verification email.'
      );
    } finally {
      setIsResending(false);
    }
  };

  if (pendingEmail) {
    return (
      <AuthLayout>
        <div className="mx-auto w-full max-w-md text-center">
          <div
            className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border ${
              initialEmailSent
                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                : 'border-amber-400/40 bg-amber-500/20 text-amber-300'
            }`}
          >
            {initialEmailSent ? (
              <MailCheck className="h-8 w-8" />
            ) : (
              <MailWarning className="h-8 w-8" />
            )}
          </div>

          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Your account is almost ready!
          </h1>

          {initialEmailSent ? (
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              We have sent a verification link to your email address (
              <strong className="text-amber-200">{pendingEmail}</strong>). Please
              verify your email to activate your account.
            </p>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Your account for{' '}
              <strong className="text-amber-200">{pendingEmail}</strong> was
              created, but the verification email could not be delivered yet.
            </p>
          )}

          {deliveryStatusMessage && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-left text-xs text-emerald-200 sm:text-sm"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{deliveryStatusMessage}</span>
            </div>
          )}

          {deliveryErrorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-left text-xs text-rose-200 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{deliveryErrorMessage}</span>
            </div>
          )}

          <p className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-400">
            Please check your inbox and <strong>Spam / Junk</strong> folder for
            an email from Greeting Card Game.
          </p>

          <div className="mt-5 space-y-3">
            <p className="text-xs font-medium text-slate-400">
              Didn&apos;t receive the email? Resend verification email.
            </p>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldownSeconds > 0 || isResending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/50 bg-indigo-500/20 px-5 py-3 text-sm font-bold text-indigo-100 transition hover:bg-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isResending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending Verification Email...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {cooldownSeconds > 0
                    ? `Resend Verification Email (${cooldownSeconds}s)`
                    : 'Resend Verification Email'}
                </>
              )}
            </button>

            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-3 text-sm font-black text-slate-950 uppercase transition hover:brightness-110"
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="mx-auto w-full max-w-md">
        <div className="mb-5">
          <h1 className="text-3xl font-black tracking-tight text-white">
            Create Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Join the Greeting Card table and challenge friends in real time.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label
              htmlFor="signup-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Full Name
            </label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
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
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower & number"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2.5 pr-11 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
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

          <div>
            <label
              htmlFor="signup-confirm"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Confirm Password
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="signup-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2.5 pr-11 pl-10 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                }
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-white"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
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

        <p className="mt-5 text-center text-sm text-slate-400">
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
