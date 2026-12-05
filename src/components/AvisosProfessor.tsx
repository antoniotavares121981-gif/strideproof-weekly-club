import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { novidadesProfessor } from "@/lib/assessoria.functions";

/** Atualização leve: não baixa fotos nem planos para avisar o professor. */
export function AvisosProfessor() {
  const alunoAberto = useRouterState({ select: (s) => s.location.pathname.startsWith("/a/") });
  const buscar = useServerFn(novidadesProfessor);
  const anterior = useRef<string | null>(null);
  const { data } = useQuery({
    queryKey: ["novidades-professor"],
    queryFn: () => buscar(),
    enabled: !alunoAberto,
    refetchInterval: 4000,
    retry: 1,
  });
  const assinatura = data?.map((f) => `${f.id}:${f.atualizado_em ?? f.created_at}`).join("|") ?? "";
  useEffect(() => {
    if (!assinatura) return;
    if (anterior.current && anterior.current !== assinatura && data?.[0]) {
      toast.success(`Novo treino ou correção de ${data[0].nome} chegou no aplicativo.`, { duration: 7000 });
    }
    anterior.current = assinatura;
  }, [assinatura, data]);
  return null;
}
