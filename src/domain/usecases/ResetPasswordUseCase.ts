import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class ResetPasswordUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  canReset(email: string): Promise<boolean> {
    return this.authRepository.canResetPassword(email);
  }

  execute(email: string, newPassword: string, resetTicket: string): Promise<void> {
    return this.authRepository.resetPassword(email, newPassword, resetTicket);
  }
}
