import { formatarPace, paraSegundos } from "./envios";
import { distanciaPlanejada, type DiaPlano } from "./treino";

/** Campos incompletos ou inválidos não entram nos cálculos durante a digitação. */
export function tempoValidoSegundos(tempo: string): number | null {
  const texto = tempo.trim().toLowerCase();
  if (!/^(?:\d+(?:[.,]\d+)?(?:\s*min)?|\d+h\s*(?:[0-5]?\d)?(?:m(?:in)?)?|\d+:[0-5]\d|\d+:[0-5]\d:[0-5]\d)$/.test(texto)) return null;
  const segundos = paraSegundos(texto);
  return segundos !== null && Number.isFinite(segundos) && segundos > 0 ? segundos : null;
}

export function paceAutomatico(km: string, tempo: string): string {
  const texto = km.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(texto)) return "";
  const distancia = Number(texto.replace(",", "."));
  const segundos = tempoValidoSegundos(tempo);
  return distancia > 0 && segundos !== null ? formatarPace(segundos / distancia) : "";
}

type TempoDia = { dia: string; tempo: string };
/** Texto livre permanece intacto; só uma distância explícita permite calcular o pace. */
export function atualizarDiaPlano(dia: DiaPlano, campo: keyof DiaPlano, valor: string): DiaPlano {
  const atualizado = { ...dia, [campo]: valor };
  if (campo !== "km" && campo !== "tempo") return atualizado;
  const distancia = distanciaPlanejada(atualizado.km);
  return { ...atualizado, pace: distancia !== undefined ? paceAutomatico(String(distancia), atualizado.tempo ?? "") : dia.pace };
}

type DistanciaDia = { dia: string; km: string };

/** A prévia do dia substitui o mesmo dia salvo, sem somar duas vezes. */
export function totalTempoSemana(registros: TempoDia[], previa?: TempoDia): string {
  const segundos = registros
    .filter((registro) => registro.dia !== previa?.dia)
    .reduce((total, registro) => total + (tempoValidoSegundos(registro.tempo) ?? 0), 0)
    + (previa ? tempoValidoSegundos(previa.tempo) ?? 0 : 0);
  const total = Math.round(segundos);
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function distanciaValida(km: string): number | null {
  const texto = km.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(texto)) return null;
  const valor = Number(texto.replace(",", "."));
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

/** Soma somente distâncias numéricas; texto livre do professor nunca vira número inventado. */
export function totalDistanciaSemana(registros: DistanciaDia[], previa?: DistanciaDia): string {
  const total = registros
    .filter((registro) => registro.dia !== previa?.dia)
    .reduce((soma, registro) => soma + (distanciaValida(registro.km) ?? 0), 0)
    + (previa ? distanciaValida(previa.km) ?? 0 : 0);
  return `${String(Number(total.toFixed(2))).replace(".", ",")} km`;
}
