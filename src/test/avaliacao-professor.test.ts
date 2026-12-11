import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ aluno: vi.fn(), semana: vi.fn(), historico: vi.fn(), feitos: vi.fn(), registro: vi.fn(), update: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    validator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) => handler({ data: validate(args.data) }) }),
    handler: (handler: unknown) => handler,
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const chain = {
        select: () => chain, eq: () => chain, not: () => chain, is: () => chain,
        order: () => table === "semanas_aluno" ? mocks.historico() : table === "provas" ? { limit: async () => ({ data: [], error: null }) } : mocks.feitos(),
        maybeSingle: () => table === "alunos" ? mocks.aluno() : table === "semanas_aluno" ? mocks.semana() : mocks.registro(),
        update: (value: unknown) => {
          const consulta = {
            eq: () => { mocks.update(value); return consulta; },
            then: (resolve: (value: { error: null }) => unknown) => Promise.resolve({ error: null }).then(resolve),
          };
          return consulta;
        },
      };
      return chain;
    },
  },
}));

import { excluirTreino, marcarAvaliacaoVista, revisarHermes, treinoDoAluno } from "@/lib/assessoria.functions";

const avaliacao = { acertos: [], erros: [], melhorar: "Confira as parciais.", texto: "Ana, você registrou 5 km em 30 min, ritmo 6:00 /km.", em: "2026-12-10T12:00:00Z" };

describe("avaliação primeiro para o professor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.aluno.mockResolvedValue({ data: { id: "aluno", nome: "Ana", cadastro_em: "2026-12-01" }, error: null });
    mocks.semana.mockResolvedValue({ data: null, error: null });
    mocks.historico.mockResolvedValue({ data: [], error: null });
    mocks.registro.mockResolvedValue({ data: { id: "registro", avaliacao, revisado_em: null }, error: null });
    mocks.update.mockResolvedValue({ error: null });
  });

  it.each(["Hernan", "Arão", "Ana"])("não entrega a avaliação a %s antes do envio do professor", async (nome) => {
    mocks.aluno.mockResolvedValue({ data: { id: "aluno", nome, cadastro_em: "2026-12-01" }, error: null });
    mocks.feitos.mockResolvedValue({ data: [{ id: "registro", avaliacao, revisado_em: null, liberar_em: null }], error: null });
    const resultado = await treinoDoAluno({ data: { token: "a".repeat(24) } });
    expect(resultado?.feitos[0]?.avaliacao).toBeNull();
  });

  it("trava um segundo envio da mesma avaliação", async () => {
    mocks.registro.mockResolvedValue({ data: { id: "registro", avaliacao, revisado_em: "2026-12-10T12:00:00Z", liberar_em: "2026-12-10T12:00:00Z", envio_cancelado: false }, error: null });
    await expect(revisarHermes({ data: { id: "12345678-1234-4234-8234-123456789012", acao: "agora" } })).rejects.toThrow("Esta avaliação já foi enviada.");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("abrir o cartão libera a avaliação imediatamente", async () => {
    await revisarHermes({ data: { id: "12345678-1234-4234-8234-123456789012", acao: "abrir" } });
    const envio = mocks.update.mock.calls[0]?.[0];
    expect(envio).toEqual({ revisado_em: expect.any(String), liberar_em: expect.any(String), envio_cancelado: false });
    expect(envio.liberar_em).toBe(envio.revisado_em);
    mocks.feitos.mockResolvedValue({ data: [{ id: "registro", avaliacao, ...envio }], error: null });
    expect((await treinoDoAluno({ data: { token: "a".repeat(24) } }))?.feitos[0]?.avaliacao).toEqual(avaliacao);
  });

  it("reabrir não reenvia nem altera uma avaliação liberada", async () => {
    mocks.registro.mockResolvedValue({ data: { id: "registro", avaliacao, revisado_em: "2026-12-10T12:00:00Z", liberar_em: "2026-12-10T12:00:00Z", envio_cancelado: false }, error: null });
    await expect(revisarHermes({ data: { id: "12345678-1234-4234-8234-123456789012", acao: "abrir" } })).resolves.toEqual({ ok: true });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("abrir domingo mantém o horário das 22h da Bahia", async () => {
    mocks.registro.mockResolvedValue({ data: { id: "registro", avaliacao, dia: "DOMINGO", semana: "2026-12-07", revisado_em: null }, error: null });
    await revisarHermes({ data: { id: "12345678-1234-4234-8234-123456789012", acao: "abrir" } });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ liberar_em: "2026-12-14T01:00:00.000Z" }));
  });

  it("apagar no professor esconde só do professor, sem apagar o registro", async () => {
    await excluirTreino({ data: { id: "12345678-1234-4234-8234-123456789012" } });
    expect(mocks.update).toHaveBeenCalledWith({ oculto_professor_em: expect.any(String) });
  });

  it("apagar no aluno esconde só do aluno, sem apagar o registro", async () => {
    await excluirTreino({ data: { id: "12345678-1234-4234-8234-123456789012", token: "a".repeat(24) } });
    expect(mocks.update).toHaveBeenCalledWith({ oculto_aluno_em: expect.any(String) });
  });

  it("registra quando o aluno abriu uma avaliação já enviada", async () => {
    mocks.registro.mockResolvedValue({ data: { id: "registro", aluno_id: "aluno", avaliacao, revisado_em: "2026-12-10T12:00:00Z", liberar_em: "2026-12-10T12:00:00Z", envio_cancelado: false, avaliacao_vista_em: null }, error: null });
    await marcarAvaliacaoVista({ data: { id: "12345678-1234-4234-8234-123456789012", token: "a".repeat(24) } });
    expect(mocks.update).toHaveBeenCalledWith({ avaliacao_vista_em: expect.any(String) });
  });

  it("o botão de envio registra a liberação e só então o aluno recebe a avaliação completa", async () => {
    await revisarHermes({ data: { id: "12345678-1234-4234-8234-123456789012", acao: "agora" } });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ revisado_em: expect.any(String), liberar_em: expect.any(String), envio_cancelado: false }));
    const liberacao = mocks.update.mock.calls[0]?.[0];
    mocks.feitos.mockResolvedValue({ data: [{ id: "registro", avaliacao, ...liberacao }], error: null });
    const resultado = await treinoDoAluno({ data: { token: "a".repeat(24) } });
    expect(resultado?.feitos[0]?.avaliacao).toEqual(avaliacao);
  });
});