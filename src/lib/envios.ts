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

/** Retorno automático baseado nos dados, sem julgar o aluno ou inventar seu estado físico. */
export function avaliarHermes(meta: Meta, reg: Registro, nome = "Aluno"): Avaliacao {
  const distancia = Number(reg.km.replace(",", "."));
  const segundos = paraSegundos(reg.tempo) ?? 0;
  const minutos = Number((segundos / 60).toFixed(2));
  const ritmo = distancia > 0 && segundos > 0 ? segundos / distancia : (paraSegundos(reg.pace) ?? 0);
  const pace = formatarPace(ritmo);
  const acertos: string[] = [];
  const erros: string[] = []; // Campo legado: guarda diferenças objetivas, não um julgamento.
  const faixa = meta.paceMin && meta.paceMax && meta.paceMin !== meta.paceMax
    ? `faixa de ${meta.paceMin} a ${meta.paceMax}`
    : meta.paceMin || meta.paceMax ? `pedido de ${meta.paceMin || meta.paceMax}` : "";
  const temDistancia = Number.isFinite(meta.km) && meta.km > 0;
  const distanciaProxima = temDistancia && Math.abs((distancia - meta.km) / meta.km) <= 0.1;
  if (meta.km === 0) erros.push("O planejamento indicava descanso.");
  else if (temDistancia) {
    if (distanciaProxima) acertos.push("Distância próxima da meta.");
    else erros.push(`Distância ${distancia < meta.km ? "abaixo" : "acima"} dos ${km(meta.km)} km planejados.`);
  }
  const minimo = paraSegundos(meta.paceMin || meta.paceMax) ?? 0;
  const maximo = paraSegundos(meta.paceMax || meta.paceMin) ?? 0;
  const ritmoProximo = Boolean(faixa) && ritmo >= minimo - 3 && ritmo <= maximo + 3;
  if (meta.km !== 0 && faixa) {
    if (ritmoProximo) acertos.push("Pace próximo da meta.");
    else erros.push(`Pace ${ritmo < minimo ? "mais rápido que" : "acima do"} ${faixa}.`);
  }
  // Cada parte usa uma escolha independente: não recicla a mesma conversa inteira.
  const chave = `${reg.em}|${reg.dia ?? ""}|${reg.km}|${reg.tempo}|${reg.ondeAcertei ?? ""}|${reg.ondeErrei ?? ""}`;
  const escolher = (parte: string, opcoes: string[]) => {
    const hash = `${parte}|${chave}`.split("").reduce((n, letra) => (Math.imul(n ^ letra.charCodeAt(0), 16777619)) >>> 0, 2166136261);
    return opcoes[hash % opcoes.length] ?? opcoes[0]!;
  };
  const resultado = escolher("resultado", [
    `${nome}, você registrou ${km(distancia)} km em ${minutos} min, com pace médio de ${pace} /km.`,
    `No treino de ${reg.dia ?? "hoje"}, ${nome}, foram ${km(distancia)} km, ${minutos} min e pace ${pace} /km.`,
    `${nome}, seu registro mostra ${minutos} min para ${km(distancia)} km: pace calculado de ${pace} /km.`,
    `Vamos olhar seu treino, ${nome}: ${km(distancia)} km percorridos em ${minutos} min, média de ${pace} /km.`,
    `${nome}, o resultado registrado foi ${km(distancia)} km, tempo ${minutos} min, ritmo médio ${pace} /km.`,
    `Você completou um registro de ${km(distancia)} km em ${minutos} min, ${nome}; isso corresponde a ${pace} /km.`,
  ]);
  const fraseDist = !temDistancia
    ? meta.km === 0 ? "O professor indicou descanso; confirme com ele como organizar a recuperação."
      : "A prescrição está em texto livre: vou respeitar essa orientação sem inventar uma meta de distância."
    : distanciaProxima ? escolher("distancia", [
      `A distância ficou próxima dos ${km(meta.km)} km planejados; você manteve o volume proposto.`,
      `Comparando com a meta de ${km(meta.km)} km, seu volume ficou dentro da margem de comparação atual.`,
      `Você realizou um volume próximo dos ${km(meta.km)} km combinados; esse é um ponto positivo do registro.`,
    ]) : `Você registrou ${km(distancia)} km para uma meta de ${km(meta.km)} km, diferença de ${km(Math.abs(distancia - meta.km))} km ${distancia < meta.km ? "a menos" : "a mais"}; converse com o professor sobre esse volume, sem tentar compensar sozinho.`;
  const frasePace = !faixa
    ? `O pace de ${pace} /km vem do tempo total dividido pela distância; sem uma meta numérica de ritmo, não vou classificar sua velocidade.`
    : ritmoProximo ? escolher("ritmo", [
      `Sua média de ${pace} /km ficou na margem de 3 segundos por km do ${faixa}; os números indicam proximidade com o ritmo proposto.`,
      `O ritmo calculado foi ${pace} /km e ficou dentro da margem de 3 segundos por km para o ${faixa}.`,
      `Na comparação do pace, ${pace} /km está na margem de 3 segundos por km do ${faixa}, um ponto positivo desta execução.`,
    ]) : `Sua média foi ${pace} /km, ${ritmo < minimo ? "mais rápida" : "mais lenta"} que o ${faixa}; isso descreve uma diferença de ritmo, sem julgar seu esforço. Confirme o esforço indicado antes de mudar a velocidade.`;
  const tempoMeta = paraSegundos(meta.tempo ?? "");
  const fraseTempo = tempoMeta !== null && tempoMeta > 0
    ? `O tempo planejado era ${meta.tempo}; você registrou ${minutos} min. Distância e tempo juntos explicam o pace, mas a média não mostra como cada parcial variou.`
    : `Os ${minutos} min registrados ajudam a acompanhar seu volume; sem tempo planejado, não vou inventar uma comparação.`;
  const melhorar = escolher("dica", [
    "No próximo treino, comece de forma controlada e compare as parciais para observar mudanças de ritmo, sem perseguir a média a qualquer custo.",
    "Para o próximo, confira a orientação antes de sair e observe se o ritmo muda entre o começo e o fim; leve essa diferença ao professor.",
    "Na próxima corrida, use as parciais para acompanhar a regularidade; aqueça conforme a orientação e evite arrancadas para fechar o pace.",
    "No próximo dia, respeite o volume indicado e anote qualquer dificuldade; não acrescente quilômetros para compensar este registro.",
    "Sua próxima referência deve ser o plano do professor: organize o horário, observe as parciais e preserve a recuperação entre os treinos.",
    "Para o próximo treino, prepare o material e confira distância e duração; não transforme a orientação em uma disputa de velocidade.",
    "Na próxima saída, observe o esforço junto com o relógio; pare se houver mal-estar e não force o corpo para alcançar números.",
    "No próximo treino, registre o que mudou ao longo do percurso para ajudar o professor a ajustar a orientação com dados concretos.",
  ]);
  const relatos = [
    reg.ondeAcertei?.trim() ? `Você destacou: “${reg.ondeAcertei.trim()}”. Esse relato complementa os números e merece atenção no próximo treino.` : "",
    reg.ondeErrei?.trim() ? `Você relatou a dificuldade: “${reg.ondeErrei.trim()}”. Leve esse ponto ao professor para adaptar a orientação com segurança.` : "",
  ].filter(Boolean);
  const estado = escolher("estado", [
    "Esses dados mostram como foi seu desempenho registrado, mas não permitem avaliar seu estado físico ou sua recuperação.",
    "Pelos números posso descrever distância, tempo e ritmo; sua recuperação e seu estado físico precisam do seu relato e da orientação do professor.",
    "A média não revela cansaço, dor ou a regularidade de cada quilômetro; não vou presumir esses detalhes sobre você.",
  ]);
  const fechamento = erros.length === 0 ? escolher("elogio", [
    `Parabéns pelo registro, ${nome}; os valores comparáveis ficaram próximos do planejamento. Continue acompanhando sua evolução com o professor.`,
    `Bom trabalho ao registrar os dados, ${nome}; há proximidade com as metas comparáveis. O próximo passo é manter essa referência com segurança.`,
    `${nome}, há pontos positivos nos números deste treino. Guarde essa referência e siga a próxima orientação sem aumentar a carga por conta própria.`,
  ]) : escolher("fechamento", [
    `${nome}, seu registro permite conversar sobre ajustes concretos. Use essas diferenças para orientar o próximo treino, não como julgamento do seu esforço.`,
    `Você trouxe dados úteis, ${nome}; agora alinhe com o professor os pontos que ficaram diferentes da meta e siga o próximo planejamento.`,
    `${nome}, os números ajudam a entender o que aconteceu. A próxima orientação deve considerar essas diferenças e o que você relatou.`,
  ]);
  return { acertos, erros, melhorar, texto: [resultado, fraseDist, frasePace, fraseTempo, ...relatos, estado, melhorar, fechamento].join(" ") };
}
