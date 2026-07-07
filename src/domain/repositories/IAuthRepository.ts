import { User } from "@/domain/entities/User";

export interface IAuthRepository {
  register(email: string, password: string): Promise<User>;
  login(email: string, password: string): Promise<User>;
  loginWithGoogle(email: string): Promise<User>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
}
