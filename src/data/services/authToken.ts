import { getSecureToken } from "@/data/services/secureToken";

/** Header pronto pra espalhar num fetch — vazio (sem quebrar) se não houver sessão. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getSecureToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
