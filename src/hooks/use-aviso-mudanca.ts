import { useEffect, useRef } from "react";
import { toast } from "sonner";

/** Avisa só mudanças posteriores à primeira leitura; trocar de semana reinicia a referência. */
export function useAvisoMudanca(contexto: string | undefined, valor: string | null | undefined, mensagem: string) {
  const anterior = useRef<{ contexto: string; valor: string } | null>(null);
  useEffect(() => {
    if (!contexto || !valor) return;
    if (anterior.current?.contexto === contexto && anterior.current.valor !== valor) toast.success(mensagem, { duration: 6000 });
    anterior.current = { contexto, valor };
  }, [contexto, valor, mensagem]);
}
