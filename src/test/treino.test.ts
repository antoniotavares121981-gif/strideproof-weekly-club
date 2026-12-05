import { describe, expect, it } from "vitest";
import { PLANO_PADRAO, completarSemana, resumoDia, mensagemEnvioAluno, mensagemPrimeiroLink, planoValido } from "@/lib/treino";
import { linkAluno } from "@/lib/envios";

describe("treino da semana", () => {
  const T: Record<string, string> = { SEGUNDA: "20min", QUARTA: "42min", SEXTA: "58min" };
  const planoComTempo = PLANO_PADRAO.map((d) => ({ ...d, tempo: T[d.dia] ?? "" }));
  it("plano tem sempre 7 dias; dia vazio é descanso", () => {
    expect(planoValido(planoComTempo)).toBe(true);
    expect(planoValido(PLANO_PADRAO)).toBe(false);
    expect(planoValido(planoComTempo.slice(0, 3))).toBe(false);
    expect(planoComTempo.map((d) => d.dia)).toEqual(["SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"]);
    expect(planoValido(PLANO_PADRAO.map((d, i) => (i === 0 ? { ...d, pace: "rapido" } : d)))).toBe(false);
  });
  it("envia distância, tempo e ritmo dos três dias sem alterar a saudação", () => {
    const mensagem = mensagemEnvioAluno("José", "https://x.app/a/abc", planoComTempo);
    const url = new URL(linkAluno("71 98888-7777", mensagem));
    expect(url.searchParams.get("text")).toBe(mensagem);
    expect(mensagem.split("\n")[0]).toBe("Olá, José! Seu treino da semana chegou!");
    expect(mensagem).toContain("SEGUNDA: 4 km - 20min a 4:59 /km");
    expect(mensagem).toContain("QUARTA: 7 km - 42min a 6:00 /km");
    expect(mensagem).toContain("SEXTA: 10 km - 58min a 5:50 /km");
  });
  it("mensagem pro aluno tem os 3 dias e o link dele", () => {
    const m = mensagemEnvioAluno("Luiz", "https://x.app/a/abc", PLANO_PADRAO);
    expect(m).toContain("SEGUNDA: 4 km a 4:59 /km");
    expect(m).toContain("SEXTA: 10 km a 5:50 /km");
    expect(m).toContain("https://x.app/a/abc");
  });
  it("abre somente wa.me com número brasileiro e mensagem pronta", () => {
    const mensagem = mensagemEnvioAluno("José", "https://x.app/a/abc", PLANO_PADRAO);
    const url = new URL(linkAluno("71 98888-7777", mensagem));
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/5571988887777");
    expect([...url.searchParams.keys()]).toEqual(["text"]);
    expect(url.searchParams.get("text")).toBe(mensagem);
    expect(mensagem.split("\n")[0]).toBe("Olá, José! Seu treino da semana chegou!");
  });
  it("mantém segunda quarta e sexta com as metas fornecidas", () => {
    expect(PLANO_PADRAO.filter((d) => d.km).map(({ dia, km, pace }) => ({ dia, km, pace }))).toEqual([
      { dia: "SEGUNDA", km: "4", pace: "4:59" },
      { dia: "QUARTA", km: "7", pace: "6:00" },
      { dia: "SEXTA", km: "10", pace: "5:50" },
    ]);
  });
  it("plano antigo de 3 dias vira semana de 7 sem inventar descanso", () => {
    const s = completarSemana([{ dia: "QUARTA", km: "7", tempo: "40min", pace: "6:00", detalhes: "" }]);
    expect(s).toHaveLength(7);
    expect(s[2]?.km).toBe("7");
    const terca = s[1];
    if (!terca) throw new Error("Terça não encontrada");
    expect(resumoDia(terca)).toBe("");
    expect(terca.descanso).toBeUndefined();
  });
});

import { mensagemEnvioAluno as msgHermes } from "@/lib/treino";
describe("primeiro link do aluno", () => {
  it("manda cadastro e link em uma linha, sem treino nem avaliação no WhatsApp", () => {
    const m = mensagemPrimeiroLink("Ana", " https://x.app/a/abc \n");
    expect(m).toContain("Faça seu cadastro");
    expect(m).toContain("\nhttps://x.app/a/abc");
    expect(m).not.toContain("SEGUNDA:");
    expect(m).not.toContain("AVALIAÇÃO DO HERMES");
    expect(m.split("\n").at(-1)).toBe("https://x.app/a/abc");
  });
});

describe("WhatsApp curto do professor", () => {
  it("envia só treino e link, sem anexar avaliações antigas", () => {
    const m = msgHermes("Ana", "x", [{ dia: "SEGUNDA", km: "4", tempo: "20min", pace: "4:59", detalhes: "" }], [
      { dia: "SEGUNDA", avaliacao: { acertos: ["Ritmo certo."], erros: ["Correu rápido no final."], melhorar: "Segure o ritmo.", texto: "", em: "" } },
    ]);
    expect(m.startsWith("Olá, Ana! Seu treino da semana chegou!")).toBe(true);
    expect(m).not.toContain("AVALIAÇÃO DO HERMES");
    expect(m).not.toContain("O que você errou");
  });
});
