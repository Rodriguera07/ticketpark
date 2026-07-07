import { User } from "@/domain/entities/User";
import { IAuthRepository } from "@/domain/repositories/IAuthRepository";

export class GetCurrentUserUseCase {
  constructor(private readonly authRepository: IAuthRepository) {}

  execute(): Promise<User | null> {
    return this.authRepository.getCurrentUser();
  }
}
