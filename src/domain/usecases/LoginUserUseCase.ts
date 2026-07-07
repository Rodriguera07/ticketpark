import { User } from "@/domain/entities/User";
import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class LoginUserUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(email: string, password: string): Promise<User> {
    return this.authRepository.login(email, password);
  }
}
