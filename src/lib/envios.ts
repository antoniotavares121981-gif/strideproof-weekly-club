import { DIAS, km, resumoMeta, type Meta } from "./plano";

export type Aluno = { id: string; nome: string; whatsapp: string };
export type Registro = { km: string; tempo: string; pace: string; em: string; dia?: string; ondeAcertei?: string; ondeErrei?: string };

export const NOME_APP = "Assessoria de Corrida";
/** WhatsApp fixo do professor. Nunca muda. */
export const PROFESSOR_PADRAO = "71 99676-9048";
export const LINK_PROFESSOR = "https://wa.me/5571996769048?text=";

/** Só letras, números e sinais simples (sem emoji e sem acento), pra abrir liso no WhatsApp. */
export function textoSimples(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2013\u2014\u2022]/g, "-")
    .replace(/[^\x20-\x7E\n]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ +\n/g, "\n")
    .replace(/\n +/g, "\n")
    .trim();
}

export function linkProfessor(texto: string): string {
  return LINK_PROFESSOR + encodeURIComponent(textoSimples(texto));
}

/** Número do aluno no formato do WhatsApp (com 55 do Brasil). */
export function numeroWhatsApp(numero: string): string {
  const d = numero.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  return d;
}

export function numeroValido(numero: string): boolean {
  const n = numeroWhatsApp(numero);
  return n.length >= 12 && n.length <= 13;
}

export function linkAluno(numero: string, texto: string): string {
  return `https://wa.me/${numeroWhatsApp(numero)}?text=${encodeURIComponent(texto)}`;
}

export function mensagemTreinoSemana(nome: string): string {
  const linhas = [`Olá, ${nome}! Seu treino da semana chegou!`, ""];
  for (const d of DIAS) linhas.push(`*${d.curto}* - ${d.meta.tipo}: ${resumoMeta(d.meta)}`);
  linhas.push("", `Duvidas: professor ${PROFESSOR_PADRAO}`);
  return textoSimples(linhas.join("\n"));
}

// ---------- Avaliação do Hermes ----------

export function paraSegundos(t: string): number | null {
  const s = t.trim().toLowerCase().replace(",", ".");
  let m = s.match(/^(\d+)h\s*(\d{1,2})?(?:m(?:in)?)?$/);
  if (m) return Number(m[1]) * 3600 + Number(m[2] ?? 0) * 60;
  m = s.match(/^(\d+)\s*min$/);
  if (m) return Number(m[1]) * 60;
  const [a = 0, b = 0, c = 0] = s.split(":").map(Number);
  const p = s.split(":").map(Number);
  if (p.some((x) => Number.isNaN(x))) return null;
  if (p.length === 3) return a * 3600 + b * 60 + c;
  if (p.length === 2) return a * 60 + b;
  if (p.length === 1 && s) return a * 60;
  return null;
}

export function formatarPace(seg: number): string {
  const r = Math.round(seg);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
}

export type Avaliacao = { acertos: string[]; erros: string[]; melhorar: string; texto: string };

/** Avaliação detalhada e firme, com orientações que variam conforme cada registro. */
export function avaliarHermes(meta: Meta, reg: Registro, nome = "Aluno"): Avaliacao {
  const kmFeito = Number(reg.km.replace(",", "."));
  const tempoSeg = paraSegundos(reg.tempo) ?? 0;
  const minutos = Math.round(tempoSeg / 60);
  const paceSeg = kmFeito > 0 && tempoSeg > 0 ? tempoSeg / kmFeito : (paraSegundos(reg.pace) ?? 0);
  const pace = formatarPace(paceSeg);
  const acertos: string[] = [];
  const erros: string[] = [];
  const faixa = meta.paceMin && meta.paceMax && meta.paceMin !== meta.paceMax ? `faixa de ${meta.paceMin} a ${meta.paceMax}` : meta.paceMin || meta.paceMax ? `pedido de ${meta.paceMin || meta.paceMax}` : "";

  if (meta.km === 0) erros.push("Era dia de descanso.");
  else {
    if (Number.isFinite(meta.km) && meta.km > 0) {
      const dif = (kmFeito - meta.km) / meta.km;
      if (Math.abs(dif) <= 0.1) acertos.push("Distância certa.");
      else erros.push(`Distância ${dif < 0 ? "abaixo" : "acima"} dos ${km(meta.km)} km pedidos.`);
    }
    if (faixa) {
      const min = paraSegundos(meta.paceMin || meta.paceMax) ?? 0;
      const max = paraSegundos(meta.paceMax || meta.paceMin) ?? 0;
      if (paceSeg >= min - 5 && paceSeg <= max + 5) acertos.push("Pace certo.");
      else if (paceSeg < min) erros.push(`Pace ficou mais rápido que o ${faixa}.`);
      else erros.push(`Pace ficou acima do ${faixa}.`);
    }
  }

  const ok = erros.length === 0;
  const melhorar = ok
    ? "Mantém assim no próximo."
    : meta.km === 0 ? "Respeita o descanso no próximo."
    : erros.some((e) => e.includes("rápido")) ? "Segura mais no próximo."
    : erros.some((e) => e.includes("acima do")) ? "Acelera um pouco no próximo."
    : "Segue o que foi pedido no próximo.";

  // A escolha é estável para o mesmo registro e muda com dia, números, horário e comentários.
  const semente = `${reg.em}|${reg.dia ?? ""}|${reg.km}|${reg.tempo}|${reg.pace}|${reg.ondeAcertei ?? ""}|${reg.ondeErrei ?? ""}`
    .split("").reduce((total, letra) => (total * 31 + letra.charCodeAt(0)) >>> 0, 7);
  const escolher = (opcoes: string[], salto = 0) => opcoes[(semente + salto) % opcoes.length] ?? opcoes[0]!;
  const resultado = `Fez ${km(kmFeito)} km em ${minutos} min, pace ${pace}.`;
  const fraseDist = !Number.isFinite(meta.km)
    ? "O professor escreveu a distância em texto livre, então não vou inventar uma comparação numérica."
    : meta.km === 0 ? "Hoje era dia de descanso, e o corpo também evolui parado."
    : acertos.includes("Distância certa.") ? `Você cumpriu a distância pedida de ${km(meta.km)} km; isso mostra controle e atenção ao planejamento.`
    : `A distância feita não bateu com os ${km(meta.km)} km pedidos, e essa diferença precisa ser corrigida sem inventar compensação.`;
  const frasePace = !faixa
    ? `Seu pace médio foi ${pace} por km, calculado pelo tempo total dividido pela distância; guarde esse número para comparar com o próximo treino.`
    : acertos.includes("Pace certo.") ? `O pace de ${pace} ficou ${faixa.startsWith("faixa") ? `dentro da ${faixa}` : `dentro do ${faixa}`}, sinal de que você administrou bem o esforço.`
    : `O pace de ${pace} saiu ${faixa.startsWith("faixa") ? `da ${faixa}` : `do ${faixa}`}; ritmo errado muda completamente o objetivo do treino.`;
  const fraseTempo = minutos > 0
    ? escolher([
      `Foram ${minutos} minutos de trabalho; observe se você conseguiu manter a mesma qualidade do começo ao fim.`,
      `O tempo total foi ${minutos} minutos; ele precisa ser lido junto com a distância e o pace, nunca como um número isolado.`,
      `Você ficou ${minutos} minutos em movimento; no próximo, procure distribuir melhor esse tempo sem arrancar no início.`,
      `O relógio marcou ${minutos} minutos; constância no esforço vale mais do que um começo forte e um final quebrado.`,
    ])
    : "Anote sempre o tempo total para que o ritmo possa ser conferido.";
  const orientacao = ok
    ? escolher([
      "No próximo treino, comece com calma, mantenha passadas confortáveis e só pense em evoluir depois de repetir bem essa execução.",
      "Para o próximo, preserve o mesmo controle, hidrate-se e anote qualquer desconforto; bom treino não precisa virar teste de limite.",
      "A próxima meta é repetir essa regularidade: aqueça, respeite o ritmo combinado e não acrescente quilômetros por conta própria.",
      "Continue assim, mas não confunda um bom resultado com permissão para exagerar; recupere bem e chegue inteiro ao próximo dia.",
    ])
    : escolher([
      "No próximo treino, reduza a vontade de provar algo e execute exatamente o que foi combinado, sem compensar o erro de hoje.",
      "Antes do próximo, revise a meta e organize o horário; você precisa corrigir a execução, não simplesmente correr mais forte.",
      "No próximo, controle os primeiros minutos e confira o relógio com mais atenção; seguir o plano é parte do treino.",
      "Não repita o mesmo desvio: respeite a distância e o ritmo pedidos e avise o professor se existir algum impedimento real.",
    ]);
  const relato = reg.ondeErrei?.trim()
    ? `Você apontou como dificuldade: “${reg.ondeErrei.trim()}”; use esse relato para corrigir o comportamento no próximo treino.`
    : reg.ondeAcertei?.trim()
      ? `Você destacou: “${reg.ondeAcertei.trim()}”; reconheça esse acerto, mas continue prestando atenção aos números.`
      : "Preencha também onde você acertou e onde errou, porque seu relato ajuda o professor a enxergar o que os números não mostram.";
  const fechamento = ok
    ? `Parabéns pelo trabalho de hoje, ${nome}; o elogio é merecido, mas a constância da próxima semana é o que confirma sua evolução.${reg.dia ? ` Use ${reg.dia} como referência do que deu certo.` : ""}`
    : `${nome}, você treinou e registrou, mas isso não apaga os desvios; assuma o ajuste agora e execute o próximo com mais responsabilidade.${reg.dia ? ` Não repita em outro ${reg.dia} o que desviou hoje.` : ""}`;
  const texto = [
    `${ok ? "✅" : "⚠️"} ${resultado}`,
    fraseDist,
    frasePace,
    fraseTempo,
    ok ? "Você cumpriu o que foi pedido e merece o reconhecimento por isso." : `${erros.join(" ")} ${melhorar}`,
    orientacao,
    relato,
    fechamento,
  ].join(" ");
  return { acertos, erros, melhorar, texto };
}
