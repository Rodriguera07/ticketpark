import { getRedis } from "./redis";

const READ_SCRIPT = `
local version = redis.call('GET', KEYS[2])
if version == false then version = '0' end
local data = redis.call('GET', KEYS[1])
if data == false then data = '' end
return {version, data}
`;

// Upstash expõe o Redis real por trás de uma API REST, sem WATCH/MULTI — um
// Lua script via EVAL é a forma atômica de "ler versão, comparar, só então
// gravar" que sobra (CAS clássico). As duas chaves (dado + versão) são lidas
// e escritas dentro do mesmo script, então nunca ficam inconsistentes entre
// si mesmo com várias contas/requisições concorrentes batendo no mesmo par.
//
// O sinal de resultado é 'OK'/'CONFLICT' (texto, não '1'/'0') de propósito: o
// cliente @upstash/redis desserializa automaticamente qualquer elemento da
// resposta que pareça JSON válido — uma string '1' viraria o NÚMERO 1 do lado
// do TypeScript, quebrando a comparação `ok === "1"` em todo sucesso. Texto
// que não é JSON válido (nem número, nem array, nem objeto) sempre volta como
// string, então essa comparação continua confiável independente de como o
// cliente decidir (des)serializar o resto da resposta.
const CAS_SCRIPT = `
local version = redis.call('GET', KEYS[2])
if version == false then version = '0' end
if ARGV[1] ~= version then
  local data = redis.call('GET', KEYS[1])
  if data == false then data = '' end
  return {'CONFLICT', version, data}
end
local newVersion = tostring(tonumber(version) + 1)
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SET', KEYS[2], newVersion)
return {'OK', newVersion, ''}
`;

// Overwrite incondicional (sem checar versão) — existe só pra atender clientes
// que nunca viram o protocolo de `expectedVersion` (apps mobile já instalados
// antes deste lock otimista existir, que não mandam esse campo). Ainda assim
// bumpa a versão, pra ficar consistente com o que um cliente atualizado lerá
// depois. Ver `forceSet`/uso em ticketStore.ts etc.
const FORCE_SCRIPT = `
local version = redis.call('GET', KEYS[2])
if version == false then version = '0' end
local newVersion = tostring(tonumber(version) + 1)
redis.call('SET', KEYS[1], ARGV[1])
redis.call('SET', KEYS[2], newVersion)
return newVersion
`;

type ReadScriptResult = [string | number, unknown];
type CasScriptResult = [string, string | number, unknown];
type ForceScriptResult = string | number;

let readScript: { exec(keys: string[], args: string[]): Promise<ReadScriptResult> } | null = null;
let casScript: { exec(keys: string[], args: string[]): Promise<CasScriptResult> } | null = null;
let forceScript: { exec(keys: string[], args: string[]): Promise<ForceScriptResult> } | null = null;

function getReadScript() {
  if (!readScript) readScript = getRedis().createScript<ReadScriptResult>(READ_SCRIPT);
  return readScript;
}

function getCasScript() {
  if (!casScript) casScript = getRedis().createScript<CasScriptResult>(CAS_SCRIPT);
  return casScript;
}

function getForceScript() {
  if (!forceScript) forceScript = getRedis().createScript<ForceScriptResult>(FORCE_SCRIPT);
  return forceScript;
}

/**
 * O valor devolvido pelo script já pode chegar como string JSON crua OU já
 * desserializado em objeto/array/número — depende de como o cliente
 * @upstash/redis decidiu tratar aquele elemento específico da resposta (ver
 * comentário em CAS_SCRIPT). Decodifica os dois casos em vez de assumir um
 * formato fixo, pra não quebrar se esse comportamento mudar de versão.
 */
function decodeValue<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined || raw === "") return fallback;
  if (typeof raw === "string") return JSON.parse(raw) as T;
  return raw as T;
}

export interface VersionedValue<T> {
  value: T;
  version: number;
}

/** Lançado por `casSet` quando a versão esperada já não é a atual no Redis — outro
 * processo (outro dispositivo, outra aba) gravou no meio tempo. Carrega o valor/versão
 * reais pra quem chamou poder reaplicar a própria mudança por cima do dado fresco,
 * em vez de só tentar de novo "cego" com o dado antigo. */
export class VersionConflictError<T> extends Error {
  constructor(public readonly currentVersion: number, public readonly currentValue: T) {
    super("O dado foi alterado por outro dispositivo nesse meio tempo.");
    this.name = "VersionConflictError";
  }
}

/** Lê valor + versão de forma atômica (um único round-trip) — a versão devolvida é a
 * que deve ser passada como `expectedVersion` na próxima chamada a `casSet` sobre o
 * mesmo par de chaves. */
export async function versionedGet<T>(dataKey: string, versionKey: string, fallback: T): Promise<VersionedValue<T>> {
  const [version, data] = await getReadScript().exec([dataKey, versionKey], []);
  return {
    value: decodeValue<T>(data, fallback),
    version: Number(version),
  };
}

/** Grava `value` só se a versão atual no Redis ainda for `expectedVersion`. Em caso de
 * conflito, lança `VersionConflictError` com o valor/versão reais — não escreve nada. */
export async function casSet<T>(
  dataKey: string,
  versionKey: string,
  expectedVersion: number,
  value: T,
  fallback: T
): Promise<number> {
  const [ok, version, data] = await getCasScript().exec(
    [dataKey, versionKey],
    [String(expectedVersion), JSON.stringify(value)]
  );
  if (ok !== "OK") {
    throw new VersionConflictError<T>(Number(version), decodeValue<T>(data, fallback));
  }
  return Number(version);
}

/** Overwrite incondicional — ver comentário de FORCE_SCRIPT. Usado só quando não há
 * `expectedVersion` (cliente legado); clientes atualizados sempre passam por `casSet`. */
export async function forceSet<T>(dataKey: string, versionKey: string, value: T): Promise<number> {
  const version = await getForceScript().exec([dataKey, versionKey], [JSON.stringify(value)]);
  return Number(version);
}
