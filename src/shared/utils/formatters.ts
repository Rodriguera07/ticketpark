import { VehicleType } from "@/domain/entities/Ticket";

const OLD_PLATE_REGEX = /^[A-Z]{3}[0-9]{4}$/;
const MERCOSUL_PLATE_REGEX = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;

export function normalizePlate(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isMercosulPlate(plate: string): boolean {
  return MERCOSUL_PLATE_REGEX.test(normalizePlate(plate));
}

export function isValidPlate(plate: string): boolean {
  const normalized = normalizePlate(plate);
  return OLD_PLATE_REGEX.test(normalized) || MERCOSUL_PLATE_REGEX.test(normalized);
}

/**
 * Aplica máscara conforme o usuário digita, decidindo entre o padrão
 * Mercosul (ABC1D23) e o padrão antigo (ABC-1234). Os dois formatos só se
 * distinguem a partir do 5º caractere (letra = Mercosul, dígito = antigo),
 * então o traço só é inserido quando essa decisão já é possível.
 */
export function maskPlateInput(input: string): string {
  const alnum = normalizePlate(input).slice(0, 7);
  if (alnum.length <= 4) return alnum;

  const fifthChar = alnum[4];
  const isMercosul = /[A-Z]/.test(fifthChar);
  if (isMercosul) return alnum;

  return `${alnum.slice(0, 3)}-${alnum.slice(3)}`;
}

export function formatPlate(plate: string): string {
  const normalized = normalizePlate(plate);
  if (normalized.length <= 3 || isMercosulPlate(normalized)) {
    return normalized;
  }
  return `${normalized.slice(0, 3)}-${normalized.slice(3)}`;
}

/**
 * Código curto derivado do id do ticket (UUID do backend) para exibição no
 * card do painel — o id inteiro é longo demais para caber ali. Só uso
 * visual, não serve como identificador de busca.
 */
export function formatTicketNumber(id: string): string {
  return id.replace(/-/g, "").slice(-6).toUpperCase();
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const datePart = date.toLocaleDateString("pt-BR");
  const timePart = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${datePart} ${timePart}`;
}

export function formatDateTimeShort(iso: string): string {
  const date = new Date(iso);
  const datePart = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const timePart = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${datePart} ${timePart}`;
}

export function formatElapsed(iso: string): string {
  return formatDurationMinutes(Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

export function formatDurationMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.floor(totalMinutes));
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`;
}

/**
 * Variante usada nos badges de permanência do Histórico — minutos com dois
 * dígitos ("3h 08min") e suporte a dias ("13d 5h") para estadias bem longas,
 * o que formatDurationMinutes (usado no restante do app) não cobre.
 */
export function formatDurationBadge(totalMinutes: number): string {
  const minutes = Math.max(0, Math.floor(totalMinutes));
  if (minutes < 60) return `${minutes} min`;

  const totalHours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (totalHours < 24) {
    return remainingMinutes > 0 ? `${totalHours}h ${String(remainingMinutes).padStart(2, "0")}min` : `${totalHours}h`;
  }

  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;
  return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
}

export function vehicleTypeLabel(type: VehicleType): string {
  return type === "car" ? "Carro" : "Moto";
}

export function maskCnpj(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 14);

  let result = digits;
  if (digits.length > 2) result = `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length > 5) result = `${result.slice(0, 6)}.${digits.slice(5)}`;
  if (digits.length > 8) result = `${result.slice(0, 10)}/${digits.slice(8)}`;
  if (digits.length > 12) result = `${result.slice(0, 15)}-${digits.slice(12)}`;

  return result;
}

function maskCpf(digits: string): string {
  let result = digits;
  if (digits.length > 3) result = `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length > 6) result = `${result.slice(0, 7)}.${digits.slice(6)}`;
  if (digits.length > 9) result = `${result.slice(0, 11)}-${digits.slice(9)}`;
  return result;
}

/** Detecta CPF (11 dígitos) vs CNPJ (12+) enquanto o usuário digita e aplica a máscara correspondente. */
export function maskCpfCnpj(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 14);
  return digits.length > 11 ? maskCnpj(digits) : maskCpf(digits);
}

function isValidCpf(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const checkDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) {
      sum += Number(digits[i]) * (length + 1 - i);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10]);
}

function isValidCnpj(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const checkDigit = (length: number) => {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < length; i += 1) {
      sum += Number(digits[i]) * weights[i];
    }
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  return checkDigit(12) === Number(digits[12]) && checkDigit(13) === Number(digits[13]);
}

/** Valida o dígito verificador de verdade (não só o tamanho), para pegar erros de digitação antes de criar a cobrança. */
export function isValidCpfCnpj(input: string): boolean {
  const digits = input.replace(/\D/g, "");
  return digits.length === 11 ? isValidCpf(digits) : isValidCnpj(digits);
}

/** Agrupa em blocos de 4 dígitos (padrão de exibição de número de cartão), até 16 dígitos. */
export function maskCardNumber(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 16);
  return digits.match(/.{1,4}/g)?.join(" ") ?? digits;
}

/** Formata MM/AA enquanto o usuário digita a validade do cartão. */
export function maskCardExpiry(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

/** Aceita dígitos e um separador decimal (vírgula ou ponto), limitando a 2 casas. */
export function sanitizeCurrencyInput(text: string): string {
  // "85.50" (ponto do teclado numérico) é 85,50 — antes o ponto sumia e virava
  // 8550. Com vírgula presente, ou no formato "1.234", ponto é milhar.
  const dotIsThousands = text.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(text);
  const cleaned = (dotIsThousands ? text : text.replace(/\./g, ",")).replace(/[^0-9,]/g, "");
  const [integerPart, ...rest] = cleaned.split(",");
  if (rest.length === 0) return integerPart;
  return `${integerPart},${rest.join("").slice(0, 2)}`;
}

export function parseCurrencyInput(text: string): number {
  const normalized = text.replace(/\./g, "").replace(",", ".");
  const value = parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}

export function formatCurrencyInput(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

export function formatDateShort(date: Date): string {
  return date.toLocaleDateString("pt-BR");
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function shortMonthLabel(date: Date): string {
  const label = new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(date).replace(".", "");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Converte "yyyy-MM-dd" (formato de scheduledDate das reservas) para Date local, sem componente de hora. */
export function dateOnlyToDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Busca por placa (com ou sem hífen) ou modelo. */
export function matchesVehicleQuery(ticket: { plate: string; vehicleModel?: string }, query: string): boolean {
  const text = query.trim().toUpperCase();
  if (!text) return true;
  const plateQuery = normalizePlate(text);
  return (
    (plateQuery.length > 0 && normalizePlate(ticket.plate).includes(plateQuery)) ||
    Boolean(ticket.vehicleModel?.toUpperCase().includes(text))
  );
}

const BRAZIL_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;

// Mesmo deslocamento fixo usado no servidor (server/lib/reservationActivation.ts)
// pra decidir "que dia é hoje" — Brasil não observa horário de verão desde 2019.
export function todayInBrazil(): string {
  return new Date(Date.now() - BRAZIL_UTC_OFFSET_MS).toISOString().slice(0, 10);
}

function addDaysToDateOnly(value: string, days: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Rótulo amigável para a data de uma reserva (HOJE/AMANHÃ/dia da semana) —
 * mesma lógica de agrupamento por data usada no Histórico, mas para datas
 * futuras em vez de passadas.
 *
 * Compara a string "yyyy-MM-dd" direto contra o "hoje" de Brasília (mesmo
 * cálculo do servidor), em vez de montar um Date local e comparar por
 * getTime() — isso usava o fuso do DISPOSITIVO pra decidir "hoje", então um
 * aparelho configurado em outro fuso (ex: UTC) podia rotular como "AMANHÃ"
 * uma reserva que o servidor já tinha promovido a ticket ativo horas antes.
 */
export function formatReservationDateLabel(scheduledDate: string): string {
  const today = todayInBrazil();
  const tomorrow = addDaysToDateOnly(today, 1);

  if (scheduledDate === today) return "HOJE";
  if (scheduledDate === tomorrow) return "AMANHÃ";
  return dateOnlyToDate(scheduledDate)
    .toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      // Reserva de outro ano mostra o ano, senão "01 DE JAN." fica ambíguo.
      ...(scheduledDate.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" as const } : {}),
    })
    .toUpperCase();
}
