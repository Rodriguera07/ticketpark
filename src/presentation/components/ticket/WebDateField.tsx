import { useEffect, useState } from "react";
import type { ComponentType, CSSProperties, InputHTMLAttributes } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont } from "@/presentation/theme/fonts";

// @react-native-community/datetimepicker não tem implementação web (o
// arquivo genérico do pacote só faz console.warn e retorna null nessa
// plataforma) — por isso os seletores de data do relatório simplesmente não
// abriam nada no navegador. Um <input type="date"> nativo resolve sem
// precisar de mais uma dependência; escapamos da tipagem JSX do React
// Native (que não conhece tags HTML) tratando a tag como componente.
const WebInput = "input" as unknown as ComponentType<
  InputHTMLAttributes<HTMLInputElement> & { style?: CSSProperties }
>;

interface WebDateFieldProps {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  minDate?: Date;
  maxDate?: Date;
}

function toInputValue(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromInputValue(raw: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // Digitando "2027", o navegador emite 0002, 0020, 0202... e o JS converte
  // anos 0–99 em 19xx (daí o "1907"). Só vale ano completo.
  if (year < 2000) return null;
  return new Date(year, month - 1, day);
}

export function WebDateField({ label, value, onChange, minDate, maxDate }: WebDateFieldProps) {
  const committed = toInputValue(value);
  // Texto local: a digitação parcial não é sobrescrita pela data anterior.
  const [raw, setRaw] = useState(committed);
  useEffect(() => setRaw(committed), [committed]);

  const parseInRange = (text: string): Date | null => {
    const parsed = fromInputValue(text);
    if (!parsed) return null;
    if (minDate && text < toInputValue(minDate)) return null;
    if (maxDate && text > toInputValue(maxDate)) return null;
    return parsed;
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <WebInput
        type="date"
        value={raw}
        min={minDate ? toInputValue(minDate) : undefined}
        max={maxDate ? toInputValue(maxDate) : undefined}
        onChange={(event) => {
          setRaw(event.target.value);
          const parsed = parseInRange(event.target.value);
          if (parsed) onChange(parsed);
        }}
        onBlur={() => {
          if (!parseInRange(raw)) setRaw(committed);
        }}
        style={inputStyle}
      />
    </View>
  );
}

const inputStyle: CSSProperties = {
  border: "none",
  outline: "none",
  background: "transparent",
  padding: 0,
  fontFamily: "inherit",
  fontSize: 15,
  fontWeight: 700,
  color: ticketColors.textPrimary,
  width: "100%",
  cursor: "pointer",
  // Sem isso o ícone nativo do seletor de data (desenhado pelo navegador,
  // fora do nosso controle de CSS) renderiza escuro — quase invisível em
  // cima do fundo escuro do redesign.
  colorScheme: "dark",
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
});
