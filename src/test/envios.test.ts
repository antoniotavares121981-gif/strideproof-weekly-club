import { describe, expect, it } from "vitest";

import { avaliarHermes, linkAluno, linkProfessor, mensagemTreinoSemana, numeroWhatsApp, paraSegundos } from "@/lib/envios";
import { DIAS, resumoMeta } from "@/lib/plano";

const primeiroDia = DIAS[0];
if (!primeiroDia) throw new Error("Plano sem segunda-feira");
const seg = primeiroDia.meta;

describe("regras", () => {
  it("professor sempre 71 99676-9048", () => {
    expect(linkProfessor("oi")).toBe("https://wa.me/5571996769048?text=oi");
  });
  it("enviar para o aluno abre o número daquele aluno", () => {
    expect(numeroWhatsApp("(71) 98888-7777")).toBe("5571988887777");
    expect(linkAluno("71 98888-7777", "x").startsWith("https://wa.me/5571988887777?text=")).toBe(true);
  });
  it("mensagem do treino não tem emoji nem acento e tem os 7 dias", () => {
    const m = mensagemTreinoSemana("José");
    expect(m).toMatch(/^[\x20-\x7E\n]+$/);
    for (const d of ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"]) expect(m).toContain(`*${d}*`);
  });
  it("resumo no formato 9,7 km - 1h00 - 5:48-6:34 /km", () => {
    expect(resumoMeta(seg)).toBe("9,7 km - 1h00 - 5:48-6:34 /km");
  });
  it("lê tempos", () => {
    expect(paraSegundos("1h00")).toBe(3600);
    expect(paraSegundos("58:30")).toBe(3510);
  });
  it("Hermes: dentro da faixa = sem erros", () => {
    const a = avaliarHermes(seg, { km: "9,7", tempo: "1h00", pace: "6:11", em: "" });
    expect(a.erros).toHaveLength(0);
    expect(a.texto).toContain("9,7 km"); expect(a.texto).toContain("60 min"); expect(a.texto).toContain("6:11 /km");
  });
  it("Hermes: pace = tempo / distância e sem faixa inventada", () => {
    const m = { ...seg, km: 10, paceMin: "5:50", paceMax: "5:50" };
    const a = avaliarHermes(m, { km: "10", tempo: "60min", pace: "", em: "" });
    expect(a.texto).toContain("6:00 /km"); expect(a.erros).toEqual(["Pace acima do pedido de 5:50."]);
    expect(avaliarHermes(m, { km: "10", tempo: "40min", pace: "", em: "" }).texto).toContain("4:00 /km");
    expect(a.texto.split("\n")).toHaveLength(1);
  });
  it("Hermes fala bastante, cobra o próximo passo e varia conforme o registro", () => {
    const registro = { km: "9,7", tempo: "1h00", pace: "6:11", em: "2026-12-04T12:00:00Z", dia: "SEGUNDA" };
    const a = avaliarHermes(seg, registro, "Ana");
    const b = avaliarHermes(seg, { ...registro, em: "2026-12-05T12:00:00Z", dia: "QUARTA" }, "Ana");
    expect(a.texto.length).toBeGreaterThan(500);
    expect(a.texto).toContain("próximo");
    expect(a.texto).not.toMatch(/Portaria|disciplina|sessão|análise/i);
    expect(a.texto).not.toBe(b.texto);
  });
  it("Hermes: pace rápido demais = erro", () => {
    const a = avaliarHermes(seg, { km: "9,7", tempo: "50:00", pace: "5:09", em: "" });
    expect(a.erros.join()).toContain("mais rápido");
  });
  it("descreve diferenças sem julgar o aluno nem inventar seu estado físico", () => {
    const a = avaliarHermes({ ...seg, km: 10, paceMin: "6:00", paceMax: "6:00" }, { km: "8", tempo: "40min", pace: "9:00", em: "2026-12-08T12:00:00Z" });
    expect(a.erros).toHaveLength(2);
    expect(a.texto).toContain("5:00 /km");
    expect(a.texto).toContain("2 km a menos");
    expect(a.texto).not.toMatch(/errad[oa]|você está cansado|você terminou confortável/i);
  });
  it.each([
    { tempo: "58:20", esperado: "5:50" },
    { tempo: "58:10", esperado: "5:49" },
    { tempo: "58:30", esperado: "5:51" },
  ])("aceita diferença de até 3 segundos do pace 5:50 ($esperado)", ({ tempo }) => {
    const meta = { ...seg, km: 10, paceMin: "5:50", paceMax: "5:50" };
    const a = avaliarHermes(meta, { km: "10", tempo, pace: "", em: "" });
    expect(a.erros).toEqual([]);
  });
  it.each(["57:40", "59:00"])("não aceita diferença de 4 segundos do pace 5:50", (tempo) => {
    const meta = { ...seg, km: 10, paceMin: "5:50", paceMax: "5:50" };
    expect(avaliarHermes(meta, { km: "10", tempo, pace: "", em: "" }).erros).toHaveLength(1);
  });
  it("aceita exatamente 3 segundos para mais e para menos no exemplo 5:50", () => {
    const meta = { ...seg, km: 10, paceMin: "5:50", paceMax: "5:50" };
    expect(avaliarHermes(meta, { km: "10", tempo: "58:10", pace: "", em: "" }).erros).toEqual([]);
    expect(avaliarHermes(meta, { km: "10", tempo: "58:30", pace: "", em: "" }).erros).toEqual([]);
  });
  it("mantém a avaliação salva estável e varia registros de mesmo desempenho", () => {
    const registro = { km: "10", tempo: "60min", pace: "6:00", em: "2026-12-08T12:00:00Z" };
    const meta = { ...seg, km: 10, paceMin: "6:00", paceMax: "6:00" };
    expect(avaliarHermes(meta, registro)).toEqual(avaliarHermes(meta, registro));
    const mensagens = Array.from({ length: 30 }, (_, i) => avaliarHermes(meta, { ...registro, em: new Date(Date.parse(registro.em) + i * 60000).toISOString() }).texto);
    expect(new Set(mensagens).size).toBe(30);
  });
});
