import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { resendVerificationApi, verifyEmailApi } from '../services/api';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(
    'verifying'
  );
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [resendEmail, setResendEmail] = useState('');
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    let active = true;
    if (!token.trim()) {
      setStatus('error');
      setErrorMessage('Verification token is missing from the link.');
      return;
    }

    verifyEmailApi(token)
      .then(() => {
        if (!active) return;
        setStatus('success');
        window.setTimeout(() => {
          navigate('/login?verified=1', { replace: true });
        }, 1200);
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Invalid or expired verification link.'
        );
      });

    return () => {
      active = false;
    };
  }, [navigate, token]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim() || cooldownSeconds > 0 || isResending) return;
    setIsResending(true);
    setResendSuccess(null);
    setResendError(null);
    try {
      const res = await resendVerificationApi(resendEmail.trim());
      if (res.emailSent) {
        setResendSuccess('Verification email sent successfully. Check your inbox and spam folder.');
        setCooldownSeconds(60);
      } else {
        setResendSuccess(res.message);
      }
    } catch (err) {
      setResendError(
        err instanceof Error ? err.message : 'Unable to resend verification email.'
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthLayout>
      <div className="mx-auto w-full max-w-md text-center">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-amber-400" />
            <h1 className="mt-4 text-2xl font-black text-white">
              Verifying Your Email...
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Please wait while we activate your Greeting Card Game account.
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h1 className="mt-4 text-2xl font-black text-white">
              Email Verified!
            </h1>
            <p className="mt-2 text-sm text-emerald-200">
              Your account is now active. Redirecting you to Sign In...
            </p>
            <Link
              to="/login?verified=1"
              className="mt-6 inline-flex items-center justify-center rounded-2xl bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 uppercase"
            >
              Go to Sign In
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="mx-auto h-12 w-12 text-rose-400" />
            <h1 className="mt-4 text-2xl font-black text-white">
              Verification Link Issue
            </h1>
            <p className="mt-2 text-sm text-rose-200">{errorMessage}</p>

            {resendSuccess && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-left text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{resendSuccess}</span>
              </div>
            )}

            {resendError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-left text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{resendError}</span>
              </div>
            )}

            <form
              onSubmit={handleResend}
              className="mt-6 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-left"
            >
              <label
                htmlFor="resend-email"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Didn&apos;t receive the email? Resend verification email.
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="resend-email"
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isResending || cooldownSeconds > 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isResending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {cooldownSeconds > 0
                  ? `Resend Verification Email (${cooldownSeconds}s)`
                  : 'Resend Verification Email'}
              </button>
              <p className="text-[11px] text-slate-400">
                Remember to check your spam or junk folder if you do not see the
                email in your primary inbox.
              </p>
            </form>

            <Link
              to="/login"
              className="mt-5 inline-block text-sm font-bold text-amber-300 hover:text-amber-200"
            >
              Back to Sign In
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
