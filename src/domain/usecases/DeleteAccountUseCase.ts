import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class DeleteAccountUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(): Promise<void> {
    return this.authRepository.deleteAccount();
  }
}
