import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import hermes from "@/assets/hermes.jpg";
import { novidadesProfessor } from "@/lib/assessoria.functions";
import { RevisaoHermes } from "@/components/RevisaoHermes";
import { avaliacaoLiberada } from "@/lib/semanas";

const letraSimples = { fontFamily: "Arial, Helvetica, sans-serif" };

function status(f: { revisado_em?: string | null; liberar_em?: string | null; envio_cancelado?: boolean }) {
  if (!f.revisado_em || f.envio_cancelado || !f.liberar_em) return "Aguardando o professor conferir";
  return new Date(f.liberar_em).getTime() > Date.now() ? "Enviando pro aluno" : "Enviado pro aluno";
}

/** Topo da tela inicial: foto, título e respostas dos alunos para conferir. */
export function PlanilhaProfessor() {
  const buscar = useServerFn(novidadesProfessor);
  const { data, isPending } = useQuery({ queryKey: ["novidades-professor"], queryFn: () => buscar(), refetchInterval: 4000, retry: 1 });
  return (
    <section style={letraSimples} className="space-y-4 px-5 pt-6 text-center">
      <img src={hermes} alt="Professor de corrida" width={816} height={816} className="mx-auto aspect-square w-full max-w-xs rounded-2xl object-cover object-top" />
      <div>
        <h1 style={letraSimples} className="text-3xl font-bold normal-case tracking-normal text-foreground">Painel do professor</h1>
        <p className="text-xl text-foreground">Planilha de treino</p>
      </div>
      <div className="overflow-x-auto rounded-xl bg-paper text-left text-paper-foreground">
        <table style={letraSimples} className="w-full text-sm">
          <thead><tr className="border-b border-border/40"><th className="p-2">Aluno</th><th className="p-2">Data</th><th className="p-2">Treino</th><th className="p-2">Status</th></tr></thead>
          <tbody>
            {isPending ? <tr><td colSpan={4} className="p-3">Carregando...</td></tr> : null}
            {data && data.length === 0 ? <tr><td colSpan={4} className="p-3">Nenhuma resposta ainda.</td></tr> : null}
            {data?.map((f) => (
              <tr key={f.id} className="border-b border-border/20 align-top">
                <td className="p-2"><Link to="/alunos/$id" params={{ id: f.aluno_id }} className="font-bold underline">{f.nome}</Link></td>
                <td className="p-2">{new Date(f.atualizado_em ?? f.created_at).toLocaleDateString("pt-BR")}</td>
                <td className="p-2">{f.dia}: {f.km} km, {f.tempo}{f.pace ? `, ${f.pace}/km` : ""}</td>
                <td className="p-2">{status(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-4 text-left">
        {data?.filter((f) => f.avaliacao && !avaliacaoLiberada(f)).map((f) => <RevisaoHermes key={f.id} feito={f} nome={f.nome} />)}
      </div>
    </section>
  );
}
