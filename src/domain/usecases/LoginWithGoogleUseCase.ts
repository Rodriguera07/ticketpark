import { User } from "@/domain/entities/User";
import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class LoginWithGoogleUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(idToken: string): Promise<User> {
    return this.authRepository.loginWithGoogle(idToken);
  }
}
