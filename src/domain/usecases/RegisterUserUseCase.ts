import { User } from "@/domain/entities/User";
import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class RegisterUserUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(email: string, password: string): Promise<User> {
    return this.authRepository.register(email, password);
  }
}
