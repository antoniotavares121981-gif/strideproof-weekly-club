import { beforeEach, describe, expect, it, vi } from "vitest";
import { completarSemana, distanciaPlanejada, textoTreino } from "@/lib/treino";
import { avaliarHermes } from "@/lib/envios";

const mocks = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    validator: (validate: (input: unknown) => unknown) => ({
      handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) => handler({ data: validate(args.data) }),
    }),
    handler: (handler: unknown) => handler,
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ upsert: mocks.upsert }) } }));

import { salvarRascunho } from "@/lib/assessoria.functions";

describe("prescrição livre do professor", () => {
  beforeEach(() => mocks.upsert.mockResolvedValue({ error: null }));

  it("inicia todos os sete dias com Treino / KM, Tempo e Pace em branco", () => {
    const plano = completarSemana([]);
    expect(plano).toHaveLength(7);
    expect(plano.map(({ km, tempo, pace }) => ({ km, tempo, pace }))).toEqual(Array.from({ length: 7 }, () => ({ km: "", tempo: "", pace: "" })));
  });

  it("salva Treino / KM com letras e números, sem limitar a dez caracteres", async () => {
    const plano = completarSemana([]);
    const texto = "Aquecimento + 6 tiros de 400 metros + volta leve, do jeito que o professor prescreveu";
    const segunda = plano[0];
    if (!segunda) throw new Error("Semana sem segunda");
    plano[0] = { ...segunda, km: texto, tempo: "40min", pace: "6:00" };
    await salvarRascunho({ data: { id: "00000000-0000-4000-8000-000000000001", plano } });
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ rascunho: [expect.objectContaining({ km: texto, tempo: "40min", pace: "6:00" })] }), expect.anything());
  });

  it("preserva texto livre e não inventa uma distância total", () => {
    expect(textoTreino("Rodagem 5KM")).toBe("Rodagem 5KM");
    expect(distanciaPlanejada("Rodagem 5KM")).toBe(5);
    expect(distanciaPlanejada("6 tiros de 400 metros")).toBeUndefined();
    const a = avaliarHermes({ tipo: "", km: Number.NaN, tempo: "40min", paceMin: "6:00", paceMax: "6:00", detalhes: "" }, { km: "5", tempo: "30min", pace: "6:00", em: "" });
    expect(a.erros).toEqual([]);
    expect(a.texto).not.toContain("NaN");
    expect(a.acertos).not.toContain("Distância certa.");
  });
});