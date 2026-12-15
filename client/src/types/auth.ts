export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AuthResponse {
  ok: true;
  message?: string;
  data?: {
    user: AuthUser;
  };
}
