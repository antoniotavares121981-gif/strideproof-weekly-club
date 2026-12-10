import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), aluno: vi.fn(), semana: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    validator: (validate: (input: unknown) => unknown) => ({
      handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) => handler({ data: validate(args.data) }),
    }),
    handler: (handler: unknown) => handler,
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => table === "alunos"
      ? { select: () => ({ eq: () => ({ maybeSingle: mocks.aluno }) }) }
      : table === "semanas_aluno"
        ? { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.semana }) }) }) }
        : { insert: mocks.insert },
  },
}));

import { enviarFeito } from "@/lib/assessoria.functions";
import { liberacaoDomingo, semanaAtual } from "@/lib/semanas";

const fotoValida = "data:image/jpeg;base64,/9j/";

describe("envio com Hermes automático", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.aluno.mockResolvedValue({ data: { id: "aluno", nome: "Ana", cadastro_em: "2026-12-04T12:00:00Z" }, error: null });
    mocks.semana.mockResolvedValue({ data: { plano_enviado: [
      { dia: "QUARTA", km: "7", tempo: "43min", pace: "6:08", detalhes: "" },
    ] }, error: null });
    mocks.insert.mockResolvedValue({ error: null });
  });

  it("salva a avaliação completa de Ana para o professor, sem liberar ao aluno", async () => {
    await enviarFeito({ data: { token: "a".repeat(24), dia_index: 2, km: "7", tempo: "43min", pace: "6:09", foto: fotoValida } });
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      aluno_id: "aluno", dia: "QUARTA", dia_index: 2, km: "7", tempo: "43min", pace: "6:09", foto: fotoValida, avaliacao: expect.objectContaining({ erros: [] }),
      revisado_em: null, liberar_em: null, envio_cancelado: false,
    }));
  });

  it("agenda a avaliação de domingo para 22h sem liberar antes", async () => {
    mocks.semana.mockResolvedValue({ data: { plano_enviado: [
      { dia: "DOMINGO", km: "5", tempo: "30min", pace: "6:00", detalhes: "" },
    ] }, error: null });
    await enviarFeito({ data: { token: "a".repeat(24), dia_index: 6, km: "5", tempo: "30min", pace: "6:00", foto: fotoValida } });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      dia: "DOMINGO", revisado_em: expect.any(String), liberar_em: liberacaoDomingo(semanaAtual()),
    }));
  });

  it("não salva sem a foto das parciais", async () => {
    expect(() => enviarFeito({ data: { token: "a".repeat(24), dia_index: 2, km: "7", tempo: "43min", pace: "6:09", foto: null as never } })).toThrow();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("não aceita pace diferente de tempo dividido por KM", async () => {
    await expect(enviarFeito({ data: { token: "a".repeat(24), dia_index: 2, km: "7", tempo: "43min", pace: "6:08", foto: fotoValida } })).rejects.toThrow("Confira KM, tempo e pace.");
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("não informa sucesso se o treino não puder ser salvo", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "Falha ao salvar" } });
    await expect(enviarFeito({ data: { token: "a".repeat(24), dia_index: 2, km: "7", tempo: "43min", pace: "6:09", foto: fotoValida } })).rejects.toThrow("Falha ao salvar");
  });
});