import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class CheckConsentUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(): Promise<boolean> {
    return this.authRepository.checkConsent();
  }
}
