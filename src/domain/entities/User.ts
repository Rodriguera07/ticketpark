export interface User {
  id: string;
  email: string;
  // Null só para sessões salvas antes deste campo existir — nesse caso o
  // período gratuito cai de volta para a data de instalação local (ver
  // CheckTrialStatusUseCase) até o próximo login recarregar esse valor.
  createdAt: string | null;
}
