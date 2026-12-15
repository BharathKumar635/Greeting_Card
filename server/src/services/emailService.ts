import nodemailer from 'nodemailer';
import { EmailDeliveryError } from '../utils/errors';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  id: string;
}

export type EmailSenderFn = (email: OutgoingEmail) => Promise<EmailSendResult>;

function getFrontendBaseUrl(): string {
  const raw =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    'http://localhost:5173';
  const firstOrigin = raw.split(',')[0]?.trim() || 'http://localhost:5173';
  return firstOrigin.replace(/\/+$/, '');
}

export function buildVerificationUrl(token: string): string {
  const base = (
    process.env.EMAIL_VERIFICATION_URL?.trim() ||
    `${getFrontendBaseUrl()}/verify-email`
  ).replace(/\/+$/, '');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}token=${encodeURIComponent(token)}`;
}

export function buildPasswordResetUrl(token: string): string {
  const base = (
    process.env.PASSWORD_RESET_URL?.trim() ||
    `${getFrontendBaseUrl()}/reset-password`
  ).replace(/\/+$/, '');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}token=${encodeURIComponent(token)}`;
}

function stripSurroundingQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export interface GmailSmtpConfig {
  user: string;
  appPassword: string;
  from: string;
}

export function getConfiguredGmailConfig(): GmailSmtpConfig {
  const rawUser = stripSurroundingQuotes(process.env.EMAIL_USER || '');
  const rawPass = stripSurroundingQuotes(
    process.env.EMAIL_APP_PASSWORD || ''
  ).replace(/\s+/g, '');

  if (
    !rawUser ||
    !rawUser.includes('@') ||
    rawUser.toLowerCase() === 'yourgmail@gmail.com' ||
    rawUser.includes('replace_with')
  ) {
    throw new EmailDeliveryError(
      'Email service is not configured. Please set a valid EMAIL_USER.',
      'EMAIL_NOT_CONFIGURED',
      503
    );
  }

  if (
    !rawPass ||
    rawPass === 'your_google_app_password' ||
    rawPass.includes('replace_with')
  ) {
    throw new EmailDeliveryError(
      'Email service is not configured. Please set a valid EMAIL_APP_PASSWORD.',
      'EMAIL_NOT_CONFIGURED',
      503
    );
  }

  const rawFrom = stripSurroundingQuotes(
    process.env.EMAIL_FROM || `Greeting Card Game <${rawUser}>`
  );

  if (!rawFrom || !rawFrom.includes('@') || rawFrom.includes('yourgmail@gmail.com')) {
    throw new EmailDeliveryError(
      'Invalid sender email configuration (EMAIL_FROM).',
      'EMAIL_CONFIG_ERROR',
      500
    );
  }

  return {
    user: rawUser,
    appPassword: rawPass,
    from: rawFrom,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderEmailShell(params: {
  title: string;
  previewText: string;
  greetingName: string;
  introText: string;
  ctaLabel: string;
  ctaUrl: string;
  expiryNote: string;
  footerNote: string;
}): string {
  const safeName = escapeHtml(params.greetingName);
  const safeUrl = escapeHtml(params.ctaUrl);
  const safeTitle = escapeHtml(params.title);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.previewText)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#1e293b;border-radius:20px;overflow:hidden;border:1px solid #334155;">
          <tr>
            <td style="background:linear-gradient(135deg,#4f46e5 0%,#0f766e 60%,#d97706 100%);padding:28px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#fde68a;margin-bottom:6px;">
                Greeting Card Game
              </div>
              <h1 style="margin:0;font-size:24px;font-weight:800;color:#ffffff;">
                ${safeTitle}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px 0;font-size:16px;font-weight:700;color:#ffffff;">
                Hi ${safeName},
              </p>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#cbd5e1;">
                ${escapeHtml(params.introText)}
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px auto;">
                <tr>
                  <td align="center" style="border-radius:12px;background:linear-gradient(90deg,#f59e0b,#ea580c);">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:#0f172a;text-decoration:none;border-radius:12px;">
                      ${escapeHtml(params.ctaLabel)}
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 16px 0;font-size:13px;line-height:1.5;color:#fbbf24;background-color:#0f172a;padding:12px 14px;border-radius:10px;border:1px solid #334155;">
                ${escapeHtml(params.expiryNote)}
              </p>
              <p style="margin:0 0 8px 0;font-size:12px;color:#94a3b8;">
                If the button doesn&apos;t work, copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 20px 0;font-size:12px;word-break:break-all;">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;text-decoration:underline;">
                  ${safeUrl}
                </a>
              </p>
              <hr style="border:none;border-top:1px solid #334155;margin:20px 0;" />
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                ${escapeHtml(params.footerNote)}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function classifySmtpError(err: unknown): {
  userMessage: string;
  providerCode: string;
  errorCode?: string;
  responseCode?: number;
} {
  const smtpErr = err as {
    code?: string;
    responseCode?: number;
  };
  const code = smtpErr?.code;
  const responseCode = smtpErr?.responseCode;

  if (code === 'EAUTH' || responseCode === 535 || responseCode === 534) {
    return {
      userMessage:
        'Email delivery failed due to invalid Gmail SMTP credentials. Please check EMAIL_USER and EMAIL_APP_PASSWORD.',
      providerCode: 'smtp_auth_failed',
      errorCode: code,
      responseCode,
    };
  }

  if (
    code === 'ETIMEDOUT' ||
    code === 'ECONNECTION' ||
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ESOCKET'
  ) {
    return {
      userMessage:
        'Unable to connect to the Gmail SMTP server. Please try again later.',
      providerCode: 'smtp_connection_failed',
      errorCode: code,
      responseCode,
    };
  }

  if (responseCode === 550 || responseCode === 553 || code === 'EENVELOPE') {
    return {
      userMessage:
        'Email delivery was rejected for the specified recipient address.',
      providerCode: 'smtp_recipient_rejected',
      errorCode: code,
      responseCode,
    };
  }

  return {
    userMessage:
      'Email service could not deliver the email. Please try again later.',
    providerCode: 'smtp_delivery_failed',
    errorCode: code,
    responseCode,
  };
}

export function createGmailTransporter(config: GmailSmtpConfig) {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: config.user,
      pass: config.appPassword,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

const defaultEmailSender: EmailSenderFn = async (email) => {
  const config = getConfiguredGmailConfig();
  const transporter = createGmailTransporter(config);

  try {
    const info = await transporter.sendMail({
      from: config.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });

    if (!info.messageId || (Array.isArray(info.rejected) && info.rejected.length > 0)) {
      console.error('[Email Delivery Rejected]', {
        provider: 'gmail-smtp',
        to: email.to,
        subject: email.subject,
        rejectedCount: info.rejected?.length ?? 0,
      });
      throw new EmailDeliveryError(
        'Email delivery was rejected by the mail server.',
        'EMAIL_DELIVERY_FAILED',
        502,
        {
          providerCode: 'smtp_recipient_rejected',
          canResend: true,
          email: email.to,
        }
      );
    }

    return { id: info.messageId };
  } catch (err) {
    if (err instanceof EmailDeliveryError) {
      throw err;
    }

    const classified = classifySmtpError(err);
    // Log strictly non-sensitive metadata (never log passwords, app passwords, or tokens)
    console.error('[Email Delivery Error]', {
      provider: 'gmail-smtp',
      to: email.to,
      subject: email.subject,
      providerCode: classified.providerCode,
      smtpCode: classified.errorCode ?? null,
      responseCode: classified.responseCode ?? null,
    });

    throw new EmailDeliveryError(
      classified.userMessage,
      'EMAIL_DELIVERY_FAILED',
      502,
      {
        providerCode: classified.providerCode,
        canResend: true,
        email: email.to,
      }
    );
  } finally {
    transporter.close();
  }
};

let activeEmailSender: EmailSenderFn = defaultEmailSender;

export function setEmailSenderForTests(sender: EmailSenderFn | null): void {
  activeEmailSender = sender ?? defaultEmailSender;
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
}): Promise<EmailSendResult> {
  const url = buildVerificationUrl(params.token);
  const html = renderEmailShell({
    title: 'Verify Your Email Address',
    previewText:
      'Welcome to Greeting Card Game! Verify your email to activate your account.',
    greetingName: params.name,
    introText:
      'You received this email because you registered a new account on Greeting Card Game. Please verify your email address to activate your account and join multiplayer matches.',
    ctaLabel: 'Verify Email',
    ctaUrl: url,
    expiryNote:
      'This verification link expires in 24 hours and can only be used once.',
    footerNote:
      'If you did not create a Greeting Card Game account, you can safely ignore this email.',
  });

  return activeEmailSender({
    to: params.to,
    subject: 'Verify your email — Greeting Card Game',
    html,
    text: `Hi ${params.name},\n\nWelcome to Greeting Card Game! You received this email because you registered a new account.\n\nVerify your email address by opening this link (expires in 24 hours):\n${url}\n\nIf you did not create an account, you can ignore this email.\n`,
  });
}

export async function sendResendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
}): Promise<EmailSendResult> {
  const url = buildVerificationUrl(params.token);
  const html = renderEmailShell({
    title: 'Your New Verification Link',
    previewText:
      'Here is your requested Greeting Card Game email verification link.',
    greetingName: params.name,
    introText:
      'You requested a new email verification link for your Greeting Card Game account. Click the button below to activate your account.',
    ctaLabel: 'Verify Email',
    ctaUrl: url,
    expiryNote:
      'This new verification link expires in 24 hours. Any previous verification link is now invalid.',
    footerNote:
      'If you did not request a new verification email, you can ignore this message.',
  });

  return activeEmailSender({
    to: params.to,
    subject: 'New verification link — Greeting Card Game',
    html,
    text: `Hi ${params.name},\n\nYou requested a new verification link for Greeting Card Game.\n\nVerify your email by opening this link (expires in 24 hours):\n${url}\n\nPrevious verification links are no longer valid.\n`,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  token: string;
}): Promise<EmailSendResult> {
  const url = buildPasswordResetUrl(params.token);
  const html = renderEmailShell({
    title: 'Reset Your Password',
    previewText:
      'Use this time-limited link to reset your Greeting Card Game password.',
    greetingName: params.name,
    introText:
      'We received a request to reset the password for your Greeting Card Game account. Click the button below to choose a new password.',
    ctaLabel: 'Reset Password',
    ctaUrl: url,
    expiryNote:
      'This password reset link expires in 1 hour and can only be used once.',
    footerNote:
      'If you did not request a password reset, your account remains secure and no changes were made.',
  });

  return activeEmailSender({
    to: params.to,
    subject: 'Reset your password — Greeting Card Game',
    html,
    text: `Hi ${params.name},\n\nReset your Greeting Card Game password using this link (expires in 1 hour):\n${url}\n`,
  });
}
