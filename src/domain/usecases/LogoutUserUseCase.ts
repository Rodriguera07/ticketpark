import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class LogoutUserUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(): Promise<void> {
    return this.authRepository.logout();
  }
}
