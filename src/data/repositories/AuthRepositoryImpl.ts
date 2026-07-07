import { User } from "@/domain/entities/User";
import { IAuthRepository } from "@/domain/repositories/IAuthRepository";
import { AuthLocalDataSource } from "@/data/datasources/AuthLocalDataSource";

export class AuthRepositoryImpl implements IAuthRepository {
  constructor(private readonly dataSource: AuthLocalDataSource) {}

  register(email: string, password: string): Promise<User> {
    return this.dataSource.register(email, password);
  }

  login(email: string, password: string): Promise<User> {
    return this.dataSource.login(email, password);
  }

  loginWithGoogle(email: string): Promise<User> {
    return this.dataSource.loginWithGoogle(email);
  }

  logout(): Promise<void> {
    return this.dataSource.logout();
  }

  getCurrentUser(): Promise<User | null> {
    return this.dataSource.getCurrentUser();
  }
}
