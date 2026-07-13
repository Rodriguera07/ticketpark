import AsyncStorage from "@react-native-async-storage/async-storage";

// Mesma chave/campo usados por AuthApiDataSource (dono da sessão) — mora
// aqui separado porque os outros API clients (tickets, cobrança,
// notificações, assinatura) precisam do token pra assinar suas próprias
// chamadas sem depender do AuthApiDataSource inteiro.
const SESSION_KEY = "@ticketpark:auth_session";

interface StoredSessionShape {
  token?: string;
}

export async function getStoredToken(): Promise<string | null> {
  const stored = await AsyncStorage.getItem(SESSION_KEY);
  if (!stored) return null;
  const session = JSON.parse(stored) as StoredSessionShape;
  return session.token ?? null;
}

/** Header pronto pra espalhar num fetch — vazio (sem quebrar) se não houver sessão. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
