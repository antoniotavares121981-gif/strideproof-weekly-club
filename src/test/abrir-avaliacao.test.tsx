import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RevisaoHermes } from "@/components/RevisaoHermes";

const mocks = vi.hoisted(() => ({ revisar: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/assessoria.functions", () => ({ revisarHermes: mocks.revisar }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

function montar(dia = "SEXTA") {
  let callback: IntersectionObserverCallback | undefined;
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: IntersectionObserverCallback) { callback = cb; }
    observe() {}
    disconnect() {}
  });
  const feito = { id: "registro", dia_index: 4, dia, km: "5", tempo: "30 min", pace: "6:00", created_at: "2026-12-11T12:00:00Z", avaliacao: { em: "2026-12-11T12:00:00Z", texto: "Treino de 5 km.", acertos: [], erros: [], melhorar: "Confira as parciais." } };
  render(<QueryClientProvider client={new QueryClient()}><RevisaoHermes feito={feito} nome="Hernan" /></QueryClientProvider>);
  return (visivel: boolean) => act(() => callback?.([{ isIntersecting: visivel } as IntersectionObserverEntry], {} as IntersectionObserver));
}

it("não envia só por carregar; envia uma vez quando o professor visualiza", async () => {
  const visualizar = montar();
  visualizar(false);
  expect(mocks.revisar).not.toHaveBeenCalled();
  visualizar(true);
  visualizar(true);
  await waitFor(() => expect(mocks.revisar).toHaveBeenCalledTimes(1));
  expect(mocks.revisar).toHaveBeenCalledWith({ data: { id: "registro", acao: "abrir" } });
});

it("visualizar domingo não antecipa o envio agendado", () => {
  const visualizar = montar("DOMINGO");
  visualizar(true);
  expect(mocks.revisar).not.toHaveBeenCalled();
});