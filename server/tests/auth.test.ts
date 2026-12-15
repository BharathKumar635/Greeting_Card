import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { io as ioc } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/prisma/client';
import { OutgoingEmail, setEmailSenderForTests } from '../src/services/emailService';
import { createSocketServer } from '../src/socket/socketServer';

function extractTokenFromEmail(email: OutgoingEmail): string {
  const match = email.text.match(/token=([a-f0-9]+)/i);
  if (!match) {
    throw new Error(`No token found in email: ${email.text}`);
  }
  return match[1];
}

describe('Authentication, Verification, Password Reset, Sessions & Protected Routes', () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  const sentEmails: OutgoingEmail[] = [];
  const testEmails: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();

    setEmailSenderForTests(async (email) => {
      sentEmails.push(email);
      return { id: `test-email-${sentEmails.length}` };
    });

    const app = createApp('*');
    httpServer = createServer(app);
    const io = createSocketServer(httpServer, '*');
    app.set('io', io);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(() => {
    sentEmails.length = 0;
  });

  afterAll(async () => {
    setEmailSenderForTests(null);
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
    }
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('registers user, prevents duplicate email, hashes password, blocks unverified login, verifies email, logs in, persists session, and logs out', async () => {
    const email = `alice.${Date.now()}@example.com`;
    testEmails.push(email);
    const password = 'Password123!';

    // 1. Register new user
    const regRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Alice Player',
      email,
      password,
      confirmPassword: password,
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.emailVerified).toBe(false);

    // 2. Password hashed in DB (never stored plaintext) & token stored only as hash
    const dbUser = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(dbUser.passwordHash).not.toBe(password);
    expect(dbUser.passwordHash.startsWith('$2')).toBe(true);

    // 3. Verification email delivered with token & greeting
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe(email);
    expect(sentEmails[0].html).toContain('Hi Alice Player,');
    const verificationToken = extractTokenFromEmail(sentEmails[0]);
    expect(dbUser.verificationTokenHash).not.toBe(verificationToken);

    // 4. Duplicate email prevented
    const dupRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email,
      password,
      confirmPassword: password,
    });
    expect(dupRes.status).toBe(409);

    // 5. Unverified login is blocked
    const unverifiedLoginRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password });
    expect(unverifiedLoginRes.status).toBe(403);
    expect(unverifiedLoginRes.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    // 6. Resend verification rate-limited within 60s
    const rateLimitedRes = await request(baseUrl)
      .post('/api/auth/resend-verification')
      .send({ email });
    expect(rateLimitedRes.status).toBe(429);

    // Simulate cooldown elapsed -> resend succeeds with a new token
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { lastVerificationSentAt: new Date(Date.now() - 65_000) },
    });
    const resendRes = await request(baseUrl)
      .post('/api/auth/resend-verification')
      .send({ email });
    expect(resendRes.status).toBe(200);
    expect(sentEmails).toHaveLength(2);
    const refreshedToken = extractTokenFromEmail(sentEmails[1]);

    // 7. Old verification token is invalid once replaced; new token verifies account
    const oldVerifyRes = await request(baseUrl).get(
      `/api/auth/verify-email?token=${verificationToken}`
    );
    expect(oldVerifyRes.status).toBe(400);

    const verifyRes = await request(baseUrl).get(
      `/api/auth/verify-email?token=${refreshedToken}`
    );
    expect(verifyRes.status).toBe(200);

    const verifiedDbUser = await prisma.user.findUniqueOrThrow({
      where: { id: dbUser.id },
    });
    expect(verifiedDbUser.emailVerified).toBe(true);
    expect(verifiedDbUser.verificationTokenHash).toBeNull();

    // 8. Login with incorrect credentials returns generic 401
    const wrongPassRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword1!' });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.error.message).toBe('Invalid email or password.');

    const unknownEmailRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: 'nonexistent@example.com', password: 'WrongPassword1!' });
    expect(unknownEmailRes.status).toBe(401);
    expect(unknownEmailRes.body.error.message).toBe('Invalid email or password.');

    // 9. Login with correct verified credentials sets HTTP-only cookie
    const agent = request.agent(baseUrl);
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email, password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe(email);
    const setCookieHeader = loginRes.headers['set-cookie']?.[0] || '';
    expect(setCookieHeader).toContain('gc_session=');
    expect(setCookieHeader).toContain('HttpOnly');

    // 10. Session persistence on /api/auth/me
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.name).toBe('Alice Player');

    // 11. Logout invalidates session and blocks subsequent /api/auth/me
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('rejects expired verification tokens and supports full forgot-password & reset-password flow', async () => {
    const email = `bob.${Date.now()}@example.com`;
    testEmails.push(email);
    const initialPassword = 'BobPassword1!';
    const updatedPassword = 'BobNewPassword2!';

    await request(baseUrl).post('/api/auth/register').send({
      name: 'Bob Gamer',
      email,
      password: initialPassword,
      confirmPassword: initialPassword,
    });
    const firstToken = extractTokenFromEmail(sentEmails[0]);

    // Expire verification token
    await prisma.user.update({
      where: { email },
      data: { verificationTokenExpiresAt: new Date(Date.now() - 10_000) },
    });

    const expiredRes = await request(baseUrl).get(
      `/api/auth/verify-email?token=${firstToken}`
    );
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.error.code).toBe('VERIFICATION_TOKEN_EXPIRED');

    // Activate Bob via fresh resend
    await prisma.user.update({
      where: { email },
      data: { lastVerificationSentAt: new Date(Date.now() - 70_000) },
    });
    await request(baseUrl)
      .post('/api/auth/resend-verification')
      .send({ email });
    const freshVerifyToken = extractTokenFromEmail(sentEmails[1]);
    await request(baseUrl).get(`/api/auth/verify-email?token=${freshVerifyToken}`);

    // Log Bob in to verify reset invalidates existing sessions
    const bobAgent = request.agent(baseUrl);
    await bobAgent.post('/api/auth/login').send({ email, password: initialPassword });
    expect((await bobAgent.get('/api/auth/me')).status).toBe(200);

    // Forgot password sends reset link
    const forgotRes = await request(baseUrl)
      .post('/api/auth/forgot-password')
      .send({ email });
    expect(forgotRes.status).toBe(200);
    expect(sentEmails).toHaveLength(3);
    const resetToken = extractTokenFromEmail(sentEmails[2]);

    // Reset password updates hash, invalidates token & revokes existing sessions
    const resetRes = await request(baseUrl).post('/api/auth/reset-password').send({
      token: resetToken,
      password: updatedPassword,
      confirmPassword: updatedPassword,
    });
    expect(resetRes.status).toBe(200);

    // Old session revoked
    expect((await bobAgent.get('/api/auth/me')).status).toBe(401);

    // Single-use reset token cannot be reused
    const reuseRes = await request(baseUrl).post('/api/auth/reset-password').send({
      token: resetToken,
      password: updatedPassword,
      confirmPassword: updatedPassword,
    });
    expect(reuseRes.status).toBe(400);

    // Old password fails; new password succeeds
    const oldLoginRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password: initialPassword });
    expect(oldLoginRes.status).toBe(401);

    const newLoginRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password: updatedPassword });
    expect(newLoginRes.status).toBe(200);
  });

  it('protects room REST endpoints and Socket.IO connections from unauthenticated access', async () => {
    const unauthRoomRes = await request(baseUrl).post('/api/rooms').send({});
    expect(unauthRoomRes.status).toBe(401);

    const unauthMeRes = await request(baseUrl).get('/api/auth/me');
    expect(unauthMeRes.status).toBe(401);

    const socket = ioc(baseUrl, { transports: ['websocket'] });
    const connectErr = await new Promise<Error>((resolve) => {
      socket.on('connect_error', (err) => resolve(err));
    });
    expect(connectErr.message).toBe('AUTH_REQUIRED');
    socket.disconnect();
  });

  it('rejects already-consumed verification tokens, expired sessions, and surfaces email provider failures without hiding errors', async () => {
    const { EmailDeliveryError } = await import('../src/utils/errors');

    // 1. Provider failure during registration surfaces 502 EMAIL_DELIVERY_FAILED with canResend: true
    setEmailSenderForTests(async () => {
      throw new EmailDeliveryError(
        'Email delivery failed because the email provider API key is invalid.',
        'EMAIL_DELIVERY_FAILED',
        502,
        { providerCode: 'invalid_api_key', canResend: true }
      );
    });

    const failEmail = `fail-mail.${Date.now()}@example.com`;
    testEmails.push(failEmail);

    const regFailRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Fail Mail User',
      email: failEmail,
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    expect(regFailRes.status).toBe(502);
    expect(regFailRes.body.error.code).toBe('EMAIL_DELIVERY_FAILED');
    expect(regFailRes.body.error.details.canResend).toBe(true);
    expect(regFailRes.body.error.details.email).toBe(failEmail);

    // 2. Restore working sender; user can immediately resend verification (was not blocked by 60s cooldown!)
    setEmailSenderForTests(async (email) => {
      sentEmails.push(email);
      return { id: `recovered-${sentEmails.length}` };
    });

    const resendRes = await request(baseUrl)
      .post('/api/auth/resend-verification')
      .send({ email: failEmail });
    expect(resendRes.status).toBe(200);
    expect(resendRes.body.emailSent).toBe(true);
    expect(resendRes.body.emailId).toContain('recovered-');

    const verifyToken = extractTokenFromEmail(sentEmails[0]);
    const okVerify = await request(baseUrl)
      .post('/api/auth/verify-email')
      .send({ token: verifyToken });
    expect(okVerify.status).toBe(200);

    // 3. Previously consumed token is rejected
    const reusedVerify = await request(baseUrl)
      .post('/api/auth/verify-email')
      .send({ token: verifyToken });
    expect(reusedVerify.status).toBe(400);

    // 4. Remember Me false omits Max-Age on cookie and creates ~24h session; expired session is rejected
    const agent = request.agent(baseUrl);
    const loginRes = await agent.post('/api/auth/login').send({
      email: failEmail,
      password: 'Password123!',
      rememberMe: false,
    });
    expect(loginRes.status).toBe(200);
    const cookieStr = loginRes.headers['set-cookie']?.[0] || '';
    expect(cookieStr).toContain('gc_session=');
    expect(cookieStr).not.toContain('Max-Age=');

    expect((await agent.get('/api/auth/me')).status).toBe(200);

    // Expire the session in DB
    const user = await prisma.user.findUniqueOrThrow({ where: { email: failEmail } });
    await prisma.userSession.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 5000) },
    });

    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('validates Gmail SMTP configuration, strips spaces from App Password, and rejects invalid/placeholder credentials safely', async () => {
    const { getConfiguredGmailConfig, createGmailTransporter, sendVerificationEmail } =
      await import('../src/services/emailService');

    const prevUser = process.env.EMAIL_USER;
    const prevPass = process.env.EMAIL_APP_PASSWORD;
    const prevFrom = process.env.EMAIL_FROM;

    try {
      // Placeholder values rejected
      process.env.EMAIL_USER = 'yourgmail@gmail.com';
      process.env.EMAIL_APP_PASSWORD = 'your_google_app_password';
      expect(() => getConfiguredGmailConfig()).toThrow('EMAIL_USER');

      // Missing app password rejected
      process.env.EMAIL_USER = 'sender@gmail.com';
      process.env.EMAIL_APP_PASSWORD = '';
      expect(() => getConfiguredGmailConfig()).toThrow('EMAIL_APP_PASSWORD');

      // Valid config normalizes spaces in 16-char Google App Password and targets smtp.gmail.com:465 secure TLS
      process.env.EMAIL_USER = 'sender@gmail.com';
      process.env.EMAIL_APP_PASSWORD = 'abcd efgh ijkl mnop';
      process.env.EMAIL_FROM = 'Greeting Card Game <sender@gmail.com>';
      const cfg = getConfiguredGmailConfig();
      expect(cfg).toEqual({
        user: 'sender@gmail.com',
        appPassword: 'abcdefghijklmnop',
        from: 'Greeting Card Game <sender@gmail.com>',
      });

      const transporter = createGmailTransporter(cfg);
      const opts = transporter.options as {
        host?: string;
        port?: number;
        secure?: boolean;
      };
      expect(opts.host).toBe('smtp.gmail.com');
      expect(opts.port).toBe(465);
      expect(opts.secure).toBe(true);
      transporter.close();

      // Default sender with unconfigured credentials throws 503 EMAIL_NOT_CONFIGURED
      setEmailSenderForTests(null);
      process.env.EMAIL_USER = '';
      await expect(
        sendVerificationEmail({
          to: 'test@example.com',
          name: 'Tester',
          token: 'tok123',
        })
      ).rejects.toMatchObject({ code: 'EMAIL_NOT_CONFIGURED', statusCode: 503 });
    } finally {
      process.env.EMAIL_USER = prevUser;
      process.env.EMAIL_APP_PASSWORD = prevPass;
      process.env.EMAIL_FROM = prevFrom;
    }
  });
});
