export interface AuthUser {
  id: string;
  name: string;
  email: string;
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
