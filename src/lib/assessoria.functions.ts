import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { avaliarHermes, numeroValido } from "./envios";
import { avaliacaoLiberada, horarioLiberacao, liberacaoDomingo, semanaAtual } from "./semanas";
import { paceAutomatico } from "./tempo";
import { completarSemana, diasPreenchidos, diaVazio, distanciaPlanejada, erroPlano, type AvaliacaoSalva, type DiaPlano, type Feito } from "./treino";

const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

const diaSchema = z.object({
  dia: z.string().min(1).max(20),
  tipo: z.string().trim().max(60).optional(),
  km: z.string().max(500),
  tempo: z.string().trim().max(20),
  pace: z.string().trim().max(20),
  detalhes: z.string().max(500),
  descanso: z.boolean().optional(),
});

const semanaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => { const d = new Date(`${v}T12:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && d.getUTCDay() === 1; }, "Semana inválida.");
const escolhaSemana = { semana: semanaSchema.optional() };
const tokenSchema = z.string().regex(/^[a-f0-9]{24}$/);
const kmFeitoSchema = z.string().trim().min(1).max(10).regex(/^\d+(?:[.,]\d+)?$/, "Informe a distância em KM.").refine((v) => Number(v.replace(",", ".")) > 0, "Informe uma distância maior que zero.");
const camposFeito = {
  km: kmFeitoSchema,
  tempo: z.string().trim().min(1).max(10),
  pace: z.string().trim().regex(/^\d{1,2}:[0-5]\d$/, "Confira o pace."),
  foto: z.string().startsWith("data:image/").max(1_500_000),
  onde_errei: z.string().trim().max(1000).default(""),
  onde_acertei: z.string().trim().max(1000).default(""),
};
type FeitoSemFoto = Omit<Feito, "foto">;

function paceConferido(data: { km: string; tempo: string; pace: string }): string {
  const calculado = paceAutomatico(data.km, data.tempo);
  if (!calculado || calculado !== data.pace.trim()) throw new Error("Confira KM, tempo e pace.");
  return calculado;
}

// ---------- Professor ----------

export const verProfessor = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db()).from("professor").select("nome, whatsapp").eq("id", 1).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? { nome: "", whatsapp: "" };
});

export const salvarProfessor = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ nome: z.string().trim().min(1).max(60), whatsapp: z.string().trim().min(10).max(20) }).parse(i))
  .handler(async ({ data }) => {
    const { error } = await (await db()).from("professor").upsert({ id: 1, ...data, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listarAlunos = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db()).from("alunos").select("id, nome, whatsapp, objetivo, enviado_em").order("nome");
  if (error) throw new Error(error.message);
  return data;
});

export const criarAluno = createServerFn({ method: "POST" })
  .validator((i: unknown) =>
    z.object({ nome: z.string().trim().min(1).max(50), whatsapp: z.string().trim().min(10).max(20), objetivo: z.string().trim().max(120) }).parse(i),
  )
  .handler(async ({ data }) => {
    const { data: aluno, error } = await (await db()).from("alunos").insert(data).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true, id: aluno.id };
  });

export const apagarAluno = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data }) => {
    const { error } = await (await db()).from("alunos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const verAluno = createServerFn({ method: "GET" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), ...escolhaSemana }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: a, error } = await sb.from("alunos").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!a) return null;
    const semana = data.semana ?? semanaAtual();
    const { data: s, error: es } = await sb.from("semanas_aluno").select("*").eq("aluno_id", a.id).eq("semana", semana).maybeSingle();
    if (es) throw new Error(es.message);
    const { data: historico, error: eh } = await sb.from("semanas_aluno").select("semana, tema").eq("aluno_id", a.id).order("semana", { ascending: false });
    if (eh) throw new Error(eh.message);
    const { data: f, error: e2 } = await sb.from("treinos_feitos")
      .select("id, dia_index, dia, km, tempo, pace, created_at, atualizado_em, avaliacao, semana, revisado_em, liberar_em, envio_cancelado, avaliacao_vista_em, onde_errei, onde_acertei")
      .eq("aluno_id", a.id).eq("semana", semana).is("oculto_professor_em", null).order("created_at", { ascending: false });
    if (e2) throw new Error(e2.message);
    return {
      aluno: { id: a.id, nome: a.nome, whatsapp: a.whatsapp, objetivo: a.objetivo, token: a.token, enviado_em: a.enviado_em },
      semana, atual: semanaAtual(), tema: s?.tema ?? "", historico: historico ?? [], enviado_em: s?.enviado_em ?? null,
      rascunho: completarSemana(s?.rascunho as unknown as DiaPlano[]),
      enviado: s?.plano_enviado ? completarSemana(s.plano_enviado as unknown as DiaPlano[]) : null,
      feitos: (f ?? []) as unknown as FeitoSemFoto[],
    };
  });

export const salvarRascunho = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), plano: z.array(diaSchema).length(7), tema: z.string().trim().max(120).default(""), ...escolhaSemana }).parse(i))
  .handler(async ({ data }) => {
    const aviso = erroPlano(data.plano);
    if (aviso) throw new Error(aviso);
    const { error } = await (await db()).from("semanas_aluno").upsert({ aluno_id: data.id, semana: data.semana ?? semanaAtual(), tema: data.tema, rascunho: diasPreenchidos(data.plano) }, { onConflict: "aluno_id,semana" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Só aqui o aluno passa a ver o treino. */
export const enviarPlano = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), plano: z.array(diaSchema).length(7), tema: z.string().trim().max(120).default(""), ...escolhaSemana }).parse(i))
  .handler(async ({ data }) => {
    const aviso = erroPlano(data.plano);
    if (aviso) throw new Error(aviso);
    const plano = diasPreenchidos(data.plano);
    const { error } = await (await db())
      .from("semanas_aluno")
      .upsert({ aluno_id: data.id, semana: data.semana ?? semanaAtual(), tema: data.tema, rascunho: plano, plano_enviado: plano, enviado_em: new Date().toISOString() }, { onConflict: "aluno_id,semana" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** A foto pesada só é baixada quando o professor abre aquele treino. */
export const fotoTreinoProfessor = createServerFn({ method: "GET" })
  .validator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data }) => {
    const { data: f, error } = await (await db()).from("treinos_feitos").select("foto").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    return f?.foto ?? null;
  });

/** Lista leve para avisar o professor mesmo quando ele não toca na tela. */
export const novidadesProfessor = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await db();
  const { data: feitos, error } = await sb.from("treinos_feitos").select("id, aluno_id, dia_index, dia, km, tempo, pace, created_at, atualizado_em, avaliacao, semana, revisado_em, liberar_em, envio_cancelado, avaliacao_vista_em").is("oculto_professor_em", null).order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error(error.message);
  const { data: alunos, error: ea } = await sb.from("alunos").select("id, nome");
  if (ea) throw new Error(ea.message);
  const nomes = new Map((alunos ?? []).map((a) => [a.id, a.nome]));
  return (feitos ?? []).map((f) => ({ ...(f as unknown as FeitoSemFoto & { aluno_id: string }), nome: nomes.get(f.aluno_id) ?? "Aluno" }));
});

// ---------- Provas de cada aluno ----------

const dataProvaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => {
  const d = new Date(`${v}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}, "Escolha uma data válida.");

export const listarProvas = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await db();
  const { data: provas, error } = await sb.from("provas").select("id, aluno_id, nome, data_prova").order("data_prova", { ascending: true }).limit(100);
  if (error) throw new Error(error.message);
  const { data: alunos, error: ea } = await sb.from("alunos").select("id, nome").order("nome");
  if (ea) throw new Error(ea.message);
  const nomes = new Map((alunos ?? []).map((a) => [a.id, a.nome]));
  return (provas ?? []).map((p) => ({ ...p, aluno: nomes.get(p.aluno_id) ?? "Aluno" }));
});

export const salvarProva = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ aluno_id: z.string().uuid(), nome: z.string().trim().min(1).max(120), data_prova: dataProvaSchema }).parse(i))
  .handler(async ({ data }) => {
    const { error } = await (await db()).from("provas").insert(data);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const apagarProva = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data }) => {
    const { error } = await (await db()).from("provas").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Aluno (pelo link próprio) ----------

export const treinoDoAluno = createServerFn({ method: "GET" })
  .validator((i: unknown) => z.object({ token: tokenSchema, ...escolhaSemana }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: a, error } = await sb.from("alunos").select("id, nome, objetivo, whatsapp, foto, cadastro_em").eq("token", data.token).maybeSingle();
    if (error) throw new Error(error.message);
    if (!a) return null;
    const semana = data.semana ?? semanaAtual();
    const base = {
      nome: a.nome,
      whatsapp: a.whatsapp,
      foto: a.foto,
      cadastroPendente: !a.cadastro_em,
      objetivo: a.objetivo,
      semana,
      atual: semanaAtual(),
      tema: "",
      historico: [] as { semana: string; tema: string }[],
      enviado_em: null as string | null,
      plano: null as DiaPlano[] | null,
      feitos: [] as FeitoSemFoto[],
      provas: [] as { id: string; nome: string; data_prova: string }[],
    };
    // Antes do cadastro, nenhum plano, histórico ou registro é enviado ao navegador.
    if (!a.cadastro_em) return base;
    const { data: s, error: es } = await sb.from("semanas_aluno").select("tema, plano_enviado, enviado_em").eq("aluno_id", a.id).eq("semana", semana).maybeSingle();
    if (es) throw new Error(es.message);
    const { data: h, error: eh } = await sb.from("semanas_aluno").select("semana, tema").eq("aluno_id", a.id).not("plano_enviado", "is", null).order("semana", { ascending: false });
    if (eh) throw new Error(eh.message);
    const { data: f, error: ef } = await sb.from("treinos_feitos").select("id, dia_index, dia, km, tempo, pace, created_at, atualizado_em, avaliacao, semana, revisado_em, liberar_em, envio_cancelado, avaliacao_vista_em, onde_errei, onde_acertei").eq("aluno_id", a.id).eq("semana", semana).is("oculto_aluno_em", null).order("created_at", { ascending: false });
    if (ef) throw new Error(ef.message);
    const { data: provas, error: ep } = await sb.from("provas").select("id, nome, data_prova").eq("aluno_id", a.id).order("data_prova", { ascending: true }).limit(50);
    if (ep) throw new Error(ep.message);
    // Nunca enviar uma avaliação retida ao navegador do aluno.
    const feitos = (f ?? []).map((x) => ({ ...x, avaliacao: avaliacaoLiberada(x) ? x.avaliacao : null }));
    return {
      ...base,
      tema: s?.plano_enviado ? s.tema : "",
      historico: h ?? [],
      enviado_em: s?.enviado_em ?? null,
      plano: s?.plano_enviado ? completarSemana(s.plano_enviado as unknown as DiaPlano[]) : null,
      feitos: feitos as unknown as FeitoSemFoto[],
      provas: provas ?? [],
    };
  });

export const cadastrarAlunoPeloLink = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({
    token: tokenSchema,
    nome: z.string().trim().min(1).max(50),
    whatsapp: z.string().trim().min(10).max(20).refine(numeroValido, "Informe um telefone válido com DDD."),
    foto: z.string().startsWith("data:image/").max(1_500_000).nullable(),
  }).parse(i))
  .handler(async ({ data }) => {
    const { data: aluno, error } = await (await db()).from("alunos").update({
      nome: data.nome,
      whatsapp: data.whatsapp,
      foto: data.foto,
      cadastro_em: new Date().toISOString(),
    }).eq("token", data.token).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!aluno) throw new Error("Link inválido.");
    return { ok: true };
  });

export const enviarFeito = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ token: tokenSchema, ...escolhaSemana, dia_index: z.number().int().min(0).max(6), ...camposFeito }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const pace = paceConferido(data);
    const { data: a, error: ea } = await sb.from("alunos").select("id, nome, cadastro_em").eq("token", data.token).maybeSingle();
    if (ea) throw new Error(ea.message);
    if (!a) throw new Error("Aluno não encontrado.");
    if (!a.cadastro_em) throw new Error("Faça seu cadastro antes de enviar o treino.");
    const semana = data.semana ?? semanaAtual();
    if (semana !== semanaAtual()) throw new Error("Registre o treino na semana atual.");
    const { data: s, error: es } = await sb.from("semanas_aluno").select("plano_enviado").eq("aluno_id", a.id).eq("semana", semana).maybeSingle();
    if (es) throw new Error(es.message);
    const plano = s?.plano_enviado ? completarSemana(s.plano_enviado as unknown as DiaPlano[]) : null;
    const diaPlano = plano?.[data.dia_index];
    if (!diaPlano || diaPlano.descanso || diaVazio(diaPlano)) throw new Error("Treino não encontrado.");
    const em = new Date().toISOString();
    const avaliacao: AvaliacaoSalva = {
      ...avaliarHermes(
        { tipo: "", km: distanciaPlanejada(diaPlano.km) ?? Number.NaN, tempo: diaPlano.tempo ?? "", paceMin: diaPlano.pace, paceMax: diaPlano.pace, detalhes: diaPlano.detalhes },
        { km: data.km, tempo: data.tempo, pace, em, dia: diaPlano.dia, ondeAcertei: data.onde_acertei, ondeErrei: data.onde_errei },
        a.nome,
      ),
      em,
    };
    // Salva a avaliação para o professor; o aluno só recebe após envio explícito.
    const { error } = await sb.from("treinos_feitos").insert({
      aluno_id: a.id, semana, dia_index: data.dia_index, dia: diaPlano.dia, km: data.km, tempo: data.tempo, pace, foto: data.foto, onde_errei: data.onde_errei, onde_acertei: data.onde_acertei,
      avaliacao: avaliacao as never,
      revisado_em: diaPlano.dia === "DOMINGO" ? em : null,
      liberar_em: diaPlano.dia === "DOMINGO" ? liberacaoDomingo(semana) : null,
      envio_cancelado: false,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const corrigirFeito = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), token: tokenSchema, ...escolhaSemana, dia_index: z.number().int().min(0).max(6), ...camposFeito }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const pace = paceConferido(data);
    const { data: a, error: ea } = await sb.from("alunos").select("id, nome, cadastro_em").eq("token", data.token).maybeSingle();
    if (ea) throw new Error(ea.message);
    if (!a) throw new Error("Link inválido.");
    if (!a.cadastro_em) throw new Error("Faça seu cadastro antes de corrigir o treino.");
    const semana = data.semana ?? semanaAtual();
    if (semana !== semanaAtual()) throw new Error("Corrija o treino na semana atual.");
    const { data: s, error: es } = await sb.from("semanas_aluno").select("plano_enviado").eq("aluno_id", a.id).eq("semana", semana).maybeSingle();
    if (es) throw new Error(es.message);
    const plano = s?.plano_enviado ? completarSemana(s.plano_enviado as unknown as DiaPlano[]) : null;
    const diaPlano = plano?.[data.dia_index];
    if (!diaPlano || diaPlano.descanso || diaVazio(diaPlano)) throw new Error("Treino não encontrado.");
    const em = new Date().toISOString();
    const avaliacao: AvaliacaoSalva = {
      ...avaliarHermes(
        { tipo: "", km: distanciaPlanejada(diaPlano.km) ?? Number.NaN, tempo: diaPlano.tempo ?? "", paceMin: diaPlano.pace, paceMax: diaPlano.pace, detalhes: diaPlano.detalhes },
        { km: data.km, tempo: data.tempo, pace, em, dia: diaPlano.dia, ondeAcertei: data.onde_acertei, ondeErrei: data.onde_errei },
        a.nome,
      ),
      em,
    };
    // Corrigir volta a segurar o resultado até o professor enviar de novo.
    const { data: corrigido, error } = await sb.from("treinos_feitos").update({
      km: data.km, tempo: data.tempo, pace, foto: data.foto, onde_errei: data.onde_errei, onde_acertei: data.onde_acertei,
      avaliacao: avaliacao as never,
      revisado_em: diaPlano.dia === "DOMINGO" ? em : null,
      liberar_em: diaPlano.dia === "DOMINGO" ? liberacaoDomingo(semana) : null,
      envio_cancelado: false, avaliacao_vista_em: null, atualizado_em: em,
    }).eq("id", data.id).eq("aluno_id", a.id).eq("semana", semana).eq("dia_index", data.dia_index).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!corrigido) throw new Error("Treino não encontrado.");
    return { ok: true };
  });

export const fotoTreinoAluno = createServerFn({ method: "GET" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), token: tokenSchema }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: a, error: ea } = await sb.from("alunos").select("id").eq("token", data.token).maybeSingle();
    if (ea) throw new Error(ea.message);
    if (!a) throw new Error("Link inválido.");
    const { data: f, error } = await sb.from("treinos_feitos").select("foto").eq("id", data.id).eq("aluno_id", a.id).maybeSingle();
    if (error) throw new Error(error.message);
    return f?.foto ?? null;
  });

/** Registra somente uma avaliação já liberada e pertencente ao dono do link. */
export const marcarAvaliacaoVista = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), token: tokenSchema }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: a, error: ea } = await sb.from("alunos").select("id, cadastro_em").eq("token", data.token).maybeSingle();
    if (ea) throw new Error(ea.message);
    if (!a?.cadastro_em) throw new Error("Link inválido.");
    const { data: f, error: ef } = await sb.from("treinos_feitos").select("id, aluno_id, avaliacao, revisado_em, liberar_em, envio_cancelado, avaliacao_vista_em").eq("id", data.id).maybeSingle();
    if (ef) throw new Error(ef.message);
    if (!f || f.aluno_id !== a.id || !f.avaliacao || !avaliacaoLiberada(f)) throw new Error("Avaliação não encontrada.");
    if (!f.avaliacao_vista_em) {
      const { error } = await sb.from("treinos_feitos").update({ avaliacao_vista_em: new Date().toISOString() }).eq("id", f.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const revisarHermes = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), acao: z.enum(["avaliar", "agora", "cancelar", "abrir"]) }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: f, error: ef } = await sb.from("treinos_feitos").select("id, dia, semana, avaliacao, revisado_em, liberar_em, envio_cancelado").eq("id", data.id).maybeSingle();
    if (ef) throw new Error(ef.message);
    if (!f?.avaliacao) throw new Error("Avaliação não encontrada.");
    if (data.acao !== "cancelar" && f.revisado_em && f.liberar_em && !f.envio_cancelado) {
      if (data.acao === "abrir") return { ok: true };
      throw new Error("Esta avaliação já foi enviada.");
    }
    const agora = new Date();
    const liberar = f.dia === "DOMINGO" ? liberacaoDomingo(f.semana) : data.acao === "agora" || data.acao === "abrir" ? agora.toISOString() : horarioLiberacao(agora);
    const alteracao = data.acao === "cancelar" ? { envio_cancelado: true, liberar_em: null } : { revisado_em: f.revisado_em ?? agora.toISOString(), liberar_em: liberar, envio_cancelado: false };
    const { error } = await sb.from("treinos_feitos").update(alteracao).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const excluirTreino = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), token: tokenSchema.optional() }).parse(i))
  .handler(async ({ data }) => {
    const sb = await db();
    let alunoId: string | undefined;
    if (data.token) {
      const { data: a, error } = await sb.from("alunos").select("id").eq("token", data.token).maybeSingle();
      if (error) throw new Error(error.message);
      if (!a) throw new Error("Link inválido.");
      alunoId = a.id;
    }
    const agora = new Date().toISOString();
    const q = alunoId
      ? sb.from("treinos_feitos").update({ oculto_aluno_em: agora }).eq("id", data.id).eq("aluno_id", alunoId)
      : sb.from("treinos_feitos").update({ oculto_professor_em: agora }).eq("id", data.id);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const limparSemana = createServerFn({ method: "POST" })
  .validator((i: unknown) => z.object({ id: z.string().uuid(), semana: semanaSchema }).parse(i))
  .handler(async ({ data }) => {
    const { error } = await (await db()).from("treinos_feitos").update({ oculto_professor_em: new Date().toISOString() }).eq("aluno_id", data.id).eq("semana", data.semana);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
