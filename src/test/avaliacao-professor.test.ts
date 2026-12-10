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
        select: () => chain, eq: () => chain, not: () => chain,
        order: () => table === "semanas_aluno" ? mocks.historico() : mocks.feitos(),
        maybeSingle: () => table === "alunos" ? mocks.aluno() : table === "semanas_aluno" ? mocks.semana() : mocks.registro(),
        update: (value: unknown) => ({ eq: () => mocks.update(value) }),
      };
      return chain;
    },
  },
}));

import { revisarHermes, treinoDoAluno } from "@/lib/assessoria.functions";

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

  it("o botão de envio registra a liberação e só então o aluno recebe a avaliação completa", async () => {
    await revisarHermes({ data: { id: "12345678-1234-4234-8234-123456789012", acao: "agora" } });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ revisado_em: expect.any(String), liberar_em: expect.any(String), envio_cancelado: false }));
    const liberacao = mocks.update.mock.calls[0]?.[0];
    mocks.feitos.mockResolvedValue({ data: [{ id: "registro", avaliacao, ...liberacao }], error: null });
    const resultado = await treinoDoAluno({ data: { token: "a".repeat(24) } });
    expect(resultado?.feitos[0]?.avaliacao).toEqual(avaliacao);
  });
});