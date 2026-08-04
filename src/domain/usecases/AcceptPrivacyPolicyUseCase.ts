import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class AcceptPrivacyPolicyUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(): Promise<void> {
    return this.authRepository.acceptPrivacyPolicy();
  }
}
