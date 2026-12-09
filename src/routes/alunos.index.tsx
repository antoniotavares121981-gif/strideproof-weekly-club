import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, ChevronRight, Trash2, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { TopoPagina } from "@/components/TopoPagina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apagarAluno, criarAluno, listarAlunos } from "@/lib/assessoria.functions";
import { numeroValido } from "@/lib/envios";

export const Route = createFileRoute("/alunos/")({
  head: () => ({
    meta: [
      { title: "Alunos — Painel do Professor" },
      { name: "description", content: "Alunos, objetivos e treinos de corrida no Painel do Professor." },
      { property: "og:title", content: "Alunos — Painel do Professor" },
      { property: "og:description", content: "Alunos, objetivos e treinos de corrida no Painel do Professor." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Alunos />,
});

export function Alunos({ mostrarBotao = true }: { mostrarBotao?: boolean } = {}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const listar = useServerFn(listarAlunos);
  const criar = useServerFn(criarAluno);
  const apagar = useServerFn(apagarAluno);
  const { data: alunos, isLoading } = useQuery({ queryKey: ["alunos"], queryFn: () => listar() });
  const [f, setF] = useState({ nome: "", whatsapp: "", objetivo: "" });
  const [novoAluno, setNovoAluno] = useState(false);
  const salvando = useRef(false);

  const cadastro = useMutation({
    mutationFn: () => criar({ data: f }),
    onSuccess: (aluno) => { setF({ nome: "", whatsapp: "", objetivo: "" }); toast.success("Aluno cadastrado!"); qc.invalidateQueries({ queryKey: ["alunos"] }); navigate({ to: "/alunos/$id", params: { id: aluno.id } }); },
    onError: () => toast.error("Não deu pra salvar. Tente de novo."),
    onSettled: () => { salvando.current = false; },
  });

  function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando.current) return;
    if (!f.nome.trim()) { toast.error("Coloque o nome do aluno."); return; }
    if (!numeroValido(f.whatsapp)) { toast.error("Número inválido. Ex.: 71 98888-7777"); return; }
    salvando.current = true;
    cadastro.mutate();
  }

  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null);
  const exclusao = useMutation({
    mutationFn: (id: string) => apagar({ data: { id } }),
    onMutate: async (id) => {
      setExcluindo(null);
      await qc.cancelQueries({ queryKey: ["alunos"] });
      const antes = qc.getQueryData<typeof alunos>(["alunos"]);
      qc.setQueryData<typeof alunos>(["alunos"], (l) => l?.filter((a) => a.id !== id));
      return { antes };
    },
    onError: (_e, _id, ctx) => { if (ctx?.antes) qc.setQueryData(["alunos"], ctx.antes); toast.error("Não deu para excluir. Tente de novo."); },
    onSuccess: () => toast.success("Aluno excluído."),
    onSettled: () => qc.invalidateQueries({ queryKey: ["alunos"] }),
  });

  return (
    <main className="mx-auto max-w-md">
      {mostrarBotao ? <div className="px-5 pt-6"><Button variant="hero" size="xl" className="h-auto min-h-20 w-full whitespace-normal text-2xl" onClick={() => document.getElementById("lista-alunos")?.scrollIntoView({ behavior: "smooth" })}><CalendarDays /> 📅 VER TREINO DA SEMANA</Button></div> : null}
      <TopoPagina titulo="Painel do Professor" />
      <div className="space-y-5 px-5">
        <ul id="lista-alunos" className="space-y-2">
          {isLoading ? <li className="text-muted-foreground">Carregando...</li> : null}
          {alunos && alunos.length === 0 ? <li className="text-muted-foreground">Nenhum aluno ainda. Cadastre abaixo.</li> : null}
          {alunos?.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-2xl bg-paper text-paper-foreground">
               <Link to="/alunos/$id" params={{ id: a.id }} className="flex min-w-0 flex-1 items-center justify-between gap-2 p-4">
                 <span className="min-w-0 break-words">
                  <span className="block text-lg font-bold">{a.nome}</span>
                   <span className="block text-sm text-paper-muted">WhatsApp: {a.whatsapp}</span>
                   <span className="block text-sm text-paper-muted">Objetivo: {a.objetivo || "Não informado"}</span>
                </span>
                <ChevronRight />
              </Link>
               <Button type="button" variant="ghost" size="icon" aria-label={`Apagar ${a.nome}`} onClick={() => setExcluindo({ id: a.id, nome: a.nome })} className="mr-2 shrink-0 text-destructive">
                <Trash2 className="h-5 w-5" />
               </Button>
            </li>
          ))}
        </ul>
        <div className="space-y-3 rounded-lg bg-secondary p-4">
          <Button type="button" variant="hero" size="xl" className="h-auto min-h-16 whitespace-normal" aria-expanded={novoAluno} onClick={() => setNovoAluno((aberto) => !aberto)}>+ NOVO ALUNO + TREINO</Button>
        {novoAluno ? <form onSubmit={cadastrar} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="nome">NOME</Label>
            <Input id="nome" maxLength={50} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} className="h-12" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="zap">NÚMERO DO WHATSAPP</Label>
            <Input id="zap" inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} className="h-12" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="obj">OBJETIVO</Label>
            <Input id="obj" maxLength={120} value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} className="h-12" />
          </div>
           <Button type="submit" variant="hero" size="lg" className="w-full" disabled={cadastro.isPending}><UserPlus /> {cadastro.isPending ? "SALVANDO..." : "SALVAR"}</Button>
        </form> : null}
        </div>
      </div>
      {excluindo ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-5" role="dialog" aria-modal="true" aria-label="Excluir aluno"><div className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
        <h2 className="font-display text-3xl">Tem certeza que quer excluir este aluno?</h2>
        <p className="font-bold">{excluindo.nome}</p>
        <div className="grid grid-cols-2 gap-2"><Button variant="destructive" size="lg" onClick={() => exclusao.mutate(excluindo.id)}>SIM</Button><Button variant="outline" size="lg" onClick={() => setExcluindo(null)}>NÃO</Button></div>
      </div></div> : null}
    </main>
  );
}
