import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    validator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) => handler({ data: validate(args.data) }) }),
    handler: (handler: unknown) => handler,
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ insert: mocks.insert }) },
}));

import { salvarProva } from "@/lib/assessoria.functions";

const prova = { aluno_id: "12345678-1234-4234-8234-123456789012", nome: "Corrida de rua", data_prova: "2026-12-20" };

describe("provas por aluno", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.insert.mockResolvedValue({ error: null });
  });

  it("salva nome, aluno e dia escolhidos pelo professor", async () => {
    await salvarProva({ data: prova });
    expect(mocks.insert).toHaveBeenCalledWith(prova);
  });

  it("não aceita uma data inexistente", async () => {
    expect(() => salvarProva({ data: { ...prova, data_prova: "2026-02-30" } })).toThrow();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
