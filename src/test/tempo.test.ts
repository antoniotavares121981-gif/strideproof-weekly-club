import { describe, expect, it } from "vitest";
import { atualizarDiaPlano, paceAutomatico, totalDistanciaSemana, totalTempoSemana } from "@/lib/tempo";

describe("cálculos automáticos do aluno", () => {
  it("professor calcula pace ao digitar KM ou tempo, inclusive com KM explícito em texto", () => {
    const dia = { dia: "SEGUNDA", km: "", tempo: "30min", pace: "", detalhes: "" };
    const atualizado = atualizarDiaPlano(dia, "km", "Rodagem 5km");
    expect(atualizado.km).toBe("Rodagem 5km");
    expect(atualizado.pace).toBe("6:00");
    expect(atualizarDiaPlano(atualizado, "tempo", "25:00").pace).toBe("5:00");
    expect(atualizarDiaPlano(atualizado, "km", "tiros leves").pace).toBe("6:00");
    expect(atualizarDiaPlano(atualizado, "tempo", "30:").pace).toBe("");
  });
  it("calcula pace dividindo o tempo pela distância e recalcula ao mudar os campos", () => {
    expect(paceAutomatico("5", "30min")).toBe("6:00");
    expect(paceAutomatico("5", "25:00")).toBe("5:00");
    expect(paceAutomatico("10", "1h00")).toBe("6:00");
    expect(paceAutomatico("9,7", "1:00:00")).toBe("6:11");
  });

  it("soma os dias salvos e o tempo digitado antes de enviar", () => {
    const registros = [{ dia: "SEGUNDA", tempo: "30min" }, { dia: "QUARTA", tempo: "1h00" }];
    expect(totalTempoSemana(registros)).toBe("01:30:00");
    expect(totalTempoSemana(registros, { dia: "SEXTA", tempo: "20:30" })).toBe("01:50:30");
    expect(totalTempoSemana(registros, { dia: "SEXTA", tempo: "25min" })).toBe("01:55:00");
  });

  it("não duplica o tempo do mesmo dia na prévia", () => {
    expect(totalTempoSemana([{ dia: "SEGUNDA", tempo: "30min" }], { dia: "SEGUNDA", tempo: "40min" })).toBe("00:40:00");
  });

  it("soma KM salvos e a distância digitada sem duplicar o mesmo dia", () => {
    const registros = [{ dia: "SEGUNDA", km: "5" }, { dia: "QUARTA", km: "7,5" }];
    expect(totalDistanciaSemana(registros)).toBe("12,5 km");
    expect(totalDistanciaSemana(registros, { dia: "SEXTA", km: "10" })).toBe("22,5 km");
    expect(totalDistanciaSemana(registros, { dia: "SEGUNDA", km: "6" })).toBe("13,5 km");
  });

  it("não calcula pace para distância zero ou campos incompletos", () => {
    expect(paceAutomatico("0", "30min")).toBe("");
    expect(paceAutomatico("", "30min")).toBe("");
    expect(paceAutomatico("5", "30:")).toBe("");
    expect(paceAutomatico("5", "-30")).toBe("");
    expect(totalTempoSemana([{ dia: "SEGUNDA", tempo: "30:" }])).toBe("00:00:00");
  });
});