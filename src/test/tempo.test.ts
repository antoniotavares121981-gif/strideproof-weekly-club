import { describe, expect, it } from "vitest";
import { paceAutomatico, totalTempoSemana } from "@/lib/tempo";

describe("cálculos automáticos do aluno", () => {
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

  it("não calcula pace para distância zero ou campos incompletos", () => {
    expect(paceAutomatico("0", "30min")).toBe("");
    expect(paceAutomatico("", "30min")).toBe("");
    expect(paceAutomatico("5", "30:")).toBe("");
    expect(paceAutomatico("5", "-30")).toBe("");
    expect(totalTempoSemana([{ dia: "SEGUNDA", tempo: "30:" }])).toBe("00:00:00");
  });
});