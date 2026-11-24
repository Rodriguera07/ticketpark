export const PASSWORD_MIN_LENGTH = 8;
export const HASH_ITERATIONS = 20_000;
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_MS = 5 * 60 * 1000;
export const SESSION_INACTIVITY_TIMEOUT_MS = 30 * 24 * 60 * 60 * 1000;

// Tempo máximo que o app aceita usar o último status de assinatura
// verificado com o servidor enquanto estiver sem internet, antes de exigir
// uma nova verificação online.
export const SUBSCRIPTION_OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000;
