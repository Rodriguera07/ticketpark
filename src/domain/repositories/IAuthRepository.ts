import { User } from "@/domain/entities/User";

export interface IAuthRepository {
  register(email: string, password: string): Promise<User>;
  login(email: string, password: string): Promise<User>;
  loginWithGoogle(idToken: string): Promise<User>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  canResetPassword(email: string): Promise<boolean>;
  resetPassword(email: string, newPassword: string, resetTicket: string): Promise<void>;
  checkConsent(): Promise<boolean>;
  acceptPrivacyPolicy(): Promise<void>;
  deleteAccount(): Promise<void>;
}
