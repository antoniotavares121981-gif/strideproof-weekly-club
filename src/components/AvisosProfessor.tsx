import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { novidadesProfessor } from "@/lib/assessoria.functions";
import { avaliacaoLiberada } from "@/lib/semanas";

/** Atualização leve: não baixa fotos nem planos para avisar o professor. */
export function AvisosProfessor() {
  const alunoAberto = useRouterState({ select: (s) => s.location.pathname.startsWith("/a/") });
  const navigate = useNavigate();
  const buscar = useServerFn(novidadesProfessor);
  const anterior = useRef<Map<string, string> | null>(null);
  const vistas = useRef<Map<string, string | null> | null>(null);
  const { data } = useQuery({
    queryKey: ["novidades-professor"],
    queryFn: () => buscar(),
    enabled: !alunoAberto,
    refetchInterval: 4000,
    retry: 1,
  });
  useEffect(() => {
    if (alunoAberto || !data) return;
    const novos = data.filter((f) => f.avaliacao && !avaliacaoLiberada(f) && !f.envio_cancelado && anterior.current?.get(f.id) !== (f.atualizado_em ?? f.created_at));
    for (const novo of novos) {
      toast.success("Tem avaliação nova do aluno pra você ver.", { duration: 15000, description: novo.nome, className: "!bg-success !text-success-foreground !font-sans", action: { label: "ABRIR", onClick: () => navigate({ to: "/alunos/$id", params: { id: novo.aluno_id } }) } });
    }
    const visualizacoes = data.filter((f) => f.avaliacao_vista_em && vistas.current?.has(f.id) && vistas.current.get(f.id) !== f.avaliacao_vista_em);
    for (const visto of visualizacoes) {
      toast.success("O aluno viu a avaliação.", { duration: 15000, description: visto.nome, className: "!bg-success !text-success-foreground !font-sans", action: { label: "ABRIR", onClick: () => navigate({ to: "/alunos/$id", params: { id: visto.aluno_id } }) } });
    }
    anterior.current = new Map(data.map((f) => [f.id, f.atualizado_em ?? f.created_at]));
    vistas.current = new Map(data.map((f) => [f.id, f.avaliacao_vista_em ?? null]));
  }, [alunoAberto, data, navigate]);
  return null;
}
