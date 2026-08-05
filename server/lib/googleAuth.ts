interface GoogleTokenInfo {
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string;
}

const ALLOWED_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

function allowedClientIds(): string[] {
  return [
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  ].filter((id): id is string => Boolean(id));
}

/**
 * Verifica o id_token do Google no servidor via endpoint tokeninfo do Google
 * (confere assinatura, emissor e expiração do lado deles) — antes disso,
 * /api/google-login confiava cegamente no e-mail decodificado no cliente,
 * então qualquer POST com um e-mail arbitrário logava ou criava a conta
 * daquele e-mail sem nenhuma prova de posse (falha crítica corrigida aqui).
 * As client IDs são "públicas por natureza" (mesmas EXPO_PUBLIC_* usadas no
 * app) — precisam estar configuradas também nas env vars do projeto Vercel
 * "server" (não só no projeto "ticketpark-app"), senão isto sempre retorna
 * null e o login com Google fica indisponível (falha segura, não aberta).
 */
export async function verifyGoogleIdToken(idToken: string): Promise<{ email: string } | null> {
  const clientIds = allowedClientIds();
  if (clientIds.length === 0) return null;

  let response: Response;
  try {
    response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  } catch {
    return null;
  }
  if (!response.ok) return null;

  const payload = (await response.json().catch(() => null)) as GoogleTokenInfo | null;
  if (!payload) return null;

  if (!payload.iss || !ALLOWED_ISSUERS.has(payload.iss)) return null;
  if (!payload.aud || !clientIds.includes(payload.aud)) return null;
  if (payload.email_verified !== "true") return null;
  if (typeof payload.email !== "string" || !payload.email.includes("@")) return null;

  return { email: payload.email.trim().toLowerCase() };
}
