export type DiaPlano = { dia: string; tipo?: string | undefined; km: string; tempo?: string | undefined; pace: string; detalhes: string; descanso?: boolean | undefined };
export type AvaliacaoSalva = { acertos: string[]; erros: string[]; melhorar: string; texto: string; em: string };
export type Feito = { id: string; dia_index: number; dia: string; km: string; tempo: string; pace: string; foto: string | null; created_at: string; atualizado_em?: string | null; avaliacao: AvaliacaoSalva | null; semana?: string; revisado_em?: string | null; liberar_em?: string | null; envio_cancelado?: boolean; avaliacao_vista_em?: string | null; onde_errei?: string; onde_acertei?: string };

export const DIAS_SEMANA = ["SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"];

const EXEMPLO: Record<string, Omit<DiaPlano, "dia">> = {
  SEGUNDA: { km: "4", pace: "4:59", detalhes: "" },
  QUARTA: { km: "7", pace: "6:00", detalhes: "" },
  SEXTA: { km: "10", pace: "5:50", detalhes: "" },
};

/** Sempre 7 dias, de SEGUNDA a DOMINGO; dias sem treino ficam vazios (descanso). */
export function completarSemana(p: DiaPlano[] | null | undefined): DiaPlano[] {
  return DIAS_SEMANA.map((dia) => {
    const d = p?.find((x) => x.dia === dia);
    return d?.descanso ? { dia, km: "", tempo: "", pace: "", detalhes: "", descanso: true } : d ? { ...d, tempo: d.tempo ?? "" } : { dia, km: "", tempo: "", pace: "", detalhes: "" };
  });
}

export const PLANO_PADRAO: DiaPlano[] = DIAS_SEMANA.map((dia) => ({ dia, tempo: "", ...(EXEMPLO[dia] ?? { km: "", pace: "", detalhes: "" }) }));

export function diaVazio(d: DiaPlano): boolean {
  return !d.km.trim() && !d.tempo?.trim() && !d.pace.trim() && !d.detalhes.trim();
}

/** 7 dias; cada dia ou fica vazio (descanso) ou tem distância, tempo e ritmo. */
export function erroPlano(p: DiaPlano[]): string | null {
  for (const d of p) {
    if (d.descanso || diaVazio(d)) continue;
    const faltam = [!d.km.trim() && "distância", !d.tempo?.trim() && "tempo", !d.pace.trim() && "ritmo"].filter(Boolean);
    if (faltam.length) return `${d.dia}: preencha ${faltam.join(" e ")}.`;
    if (!/^\d{1,2}:[0-5]\d$/.test(d.pace.trim())) return `${d.dia}: use ritmo no formato 5:30.`;
  }
  return null;
}

export function planoValido(p: DiaPlano[]): boolean {
  return p.length === 7 && erroPlano(p) === null;
}

/** Persiste somente decisões do professor; campos vazios continuam livres no editor. */
export function diasPreenchidos(p: DiaPlano[]): DiaPlano[] {
  return p.filter((d) => d.descanso || !diaVazio(d));
}

/** Ex.: "4 km a 4:59 /km" */
export function textoTreino(km: string): string {
  const texto = km.trim();
  return /^\d+(?:[.,]\d+)?$/.test(texto) ? `${texto.replace(".", ",")} km` : texto;
}

/** Só extrai uma distância quando o professor escreveu um número ou marcou km. */
export function distanciaPlanejada(texto: string): number | undefined {
  const limpo = texto.trim();
  const numero = /^\d+(?:[.,]\d+)?$/.test(limpo) ? limpo : limpo.match(/(?:^|[^\d.,])(\d+(?:[.,]\d+)?)\s*km\b/i)?.[1];
  return numero ? Number(numero.replace(",", ".")) : undefined;
}

export function resumoDia(d: DiaPlano): string {
  if (d.descanso) return "Descanso";
  if (diaVazio(d)) return "";
  return `${textoTreino(d.km)}${d.tempo?.trim() ? ` - ${d.tempo.trim()}` : ""} a ${d.pace} /km`;
}

/** Endereço público fixo do app, para o link do aluno funcionar fora do editor. */
export const SITE_APP = "https://strideproof-weekly-club.lovable.app";
export function linkDoAluno(token: string): string {
  const limpo = token.replace(/\s+/g, "").replace(/^.*\/a\//, "").replace(/^\/+|\/+$/g, "");
  return `${SITE_APP}/a/${limpo}`;
}

/** Mensagem curta: só o treino e o link numa linha sozinha, sem espaços. */
export function mensagemEnvioAluno(nome: string, link: string, plano: DiaPlano[], _feitos: Pick<Feito, "dia" | "avaliacao">[] = []): string {
  const linhas = [`Olá, ${nome}! Seu treino da semana chegou!`, ""];
  for (const d of diasPreenchidos(plano)) linhas.push(`${d.dia}: ${resumoDia(d)}`);
  linhas.push("", link.replace(/\s+/g, ""));
  return linhas.join("\n");
}

/** O WhatsApp entrega somente o primeiro acesso; o treino e as respostas ficam no app. */
export function mensagemPrimeiroLink(nome: string, link: string): string {
  return [`Olá, ${nome}! Seu treino da semana chegou!`, "", "Faça seu cadastro para receber e responder os treinos no aplicativo:", link.replace(/\s+/g, "")].join("\n");
}
