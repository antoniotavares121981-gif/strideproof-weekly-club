import { useEffect, useRef } from "react";
import { toast } from "sonner";

/** Avisa só mudanças posteriores à primeira leitura; trocar de semana reinicia a referência. */
export function useAvisoMudanca(contexto: string | undefined, valor: string | null | undefined, mensagem: string, extra?: { descricao?: string; abrir?: () => void; guardarEm?: string }) {
  const anterior = useRef<{ contexto: string; valor: string } | null>(null);
  useEffect(() => {
    if (!contexto || !valor) return;
    let visto: string | null = null;
    try { visto = extra?.guardarEm ? localStorage.getItem(extra.guardarEm) : null; } catch { /* sem armazenamento */ }
    const mudouAgora = anterior.current?.contexto === contexto && anterior.current.valor !== valor;
    const mudouFora = !anterior.current && extra?.guardarEm && visto !== null && visto !== valor;
    if (mudouAgora || mudouFora) toast.success(mensagem, { duration: 10000, description: extra?.descricao, action: extra?.abrir ? { label: "ABRIR", onClick: extra.abrir } : undefined });
    try { if (extra?.guardarEm) localStorage.setItem(extra.guardarEm, valor); } catch { /* sem armazenamento */ }
    anterior.current = { contexto, valor };
  }, [contexto, valor, mensagem]);
}
