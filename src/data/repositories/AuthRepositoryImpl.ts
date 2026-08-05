import { User } from "@/domain/entities/User";
import { IAuthRepository } from "@/domain/repositories/IAuthRepository";
import { AuthApiDataSource } from "@/data/datasources/AuthApiDataSource";

export class AuthRepositoryImpl implements IAuthRepository {
  constructor(private readonly dataSource: AuthApiDataSource) {}

  register(email: string, password: string): Promise<User> {
    return this.dataSource.register(email, password);
  }

  login(email: string, password: string): Promise<User> {
    return this.dataSource.login(email, password);
  }

  loginWithGoogle(idToken: string): Promise<User> {
    return this.dataSource.loginWithGoogle(idToken);
  }

  logout(): Promise<void> {
    return this.dataSource.logout();
  }

  getCurrentUser(): Promise<User | null> {
    return this.dataSource.getCurrentUser();
  }

  canResetPassword(email: string): Promise<boolean> {
    return this.dataSource.canResetPassword(email);
  }

  resetPassword(email: string, newPassword: string, resetTicket: string): Promise<void> {
    return this.dataSource.resetPassword(email, newPassword, resetTicket);
  }

  checkConsent(): Promise<boolean> {
    return this.dataSource.checkConsent();
  }

  acceptPrivacyPolicy(): Promise<void> {
    return this.dataSource.acceptPrivacyPolicy();
  }

  deleteAccount(): Promise<void> {
    return this.dataSource.deleteAccount();
  }
}
