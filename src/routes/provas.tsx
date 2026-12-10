import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";

import { BotaoVoltar, TopoPagina } from "@/components/TopoPagina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apagarProva, listarAlunos, listarProvas, salvarProva } from "@/lib/assessoria.functions";

export const Route = createFileRoute("/provas")({
  head: () => ({
    meta: [
      { title: "Provas dos alunos — Painel do Professor" },
      { name: "description", content: "Escolha o aluno, escreva a prova e marque o dia da corrida." },
      { property: "og:title", content: "Provas dos alunos — Painel do Professor" },
      { property: "og:description", content: "Escolha o aluno, escreva a prova e marque o dia da corrida." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Pagina,
});

function dataEscrita(data: string) {
  return new Date(`${data}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

function Pagina() {
  const qc = useQueryClient();
  const buscarAlunos = useServerFn(listarAlunos);
  const buscarProvas = useServerFn(listarProvas);
  const salvar = useServerFn(salvarProva);
  const apagar = useServerFn(apagarProva);
  const { data: alunos } = useQuery({ queryKey: ["alunos"], queryFn: () => buscarAlunos() });
  const { data: provas, isPending } = useQuery({ queryKey: ["provas"], queryFn: () => buscarProvas(), refetchInterval: 4000 });
  const [form, setForm] = useState({ aluno_id: "", nome: "", data_prova: "" });
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null);
  const [apagando, setApagando] = useState(false);

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    if (!form.aluno_id || !form.nome.trim() || !form.data_prova) {
      toast.error("Escolha o aluno, escreva a prova e escolha o dia.");
      return;
    }
    setSalvando(true);
    try {
      await salvar({ data: { ...form, nome: form.nome.trim() } });
      setForm((atual) => ({ ...atual, nome: "", data_prova: "" }));
      await qc.invalidateQueries({ queryKey: ["provas"] });
      toast.success("Prova salva no aplicativo do aluno.");
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : "Não deu para salvar a prova.");
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExclusao() {
    if (!excluindo || apagando) return;
    setApagando(true);
    try {
      await apagar({ data: { id: excluindo.id } });
      setExcluindo(null);
      await qc.invalidateQueries({ queryKey: ["provas"] });
      toast.success("Prova apagada.");
    } catch {
      toast.error("Não deu para apagar a prova.");
    } finally {
      setApagando(false);
    }
  }

  return (
    <main className="mx-auto max-w-md">
      <TopoPagina voltar={<BotaoVoltar to="/" />} titulo="PROVAS" subtitulo="Escolha o aluno e o dia da prova" />
      <div className="space-y-5 px-5 pb-8">
        <form onSubmit={cadastrar} className="space-y-3 rounded-2xl bg-secondary p-4">
          <h2 className="flex items-center gap-2 font-display text-3xl"><Trophy /> MARCAR PROVA</h2>
          <div className="space-y-1">
            <Label htmlFor="aluno-prova">ALUNO</Label>
            <select id="aluno-prova" value={form.aluno_id} onChange={(e) => setForm({ ...form, aluno_id: e.target.value })} className="h-12 w-full rounded-md border border-input bg-background px-3 text-foreground">
              <option value="">Escolha o aluno</option>
              {alunos?.map((aluno) => <option key={aluno.id} value={aluno.id}>{aluno.nome}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="nome-prova">NOME DA PROVA</Label>
            <Input id="nome-prova" maxLength={120} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="h-12" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="dia-prova">DIA DA PROVA</Label>
            <Input id="dia-prova" type="date" value={form.data_prova} onChange={(e) => setForm({ ...form, data_prova: e.target.value })} className="h-12" />
          </div>
          <Button type="submit" variant="hero" size="xl" className="w-full" disabled={salvando}><CalendarDays /> {salvando ? "SALVANDO..." : "SALVAR PROVA"}</Button>
        </form>

        <section aria-labelledby="provas-marcadas" className="space-y-3">
          <h2 id="provas-marcadas" className="font-display text-3xl">PROVAS MARCADAS</h2>
          {isPending ? <p>Carregando...</p> : null}
          {provas?.length === 0 ? <p className="rounded-2xl bg-paper p-4 text-paper-foreground">Nenhuma prova marcada ainda.</p> : null}
          {provas?.map((prova) => (
            <div key={prova.id} className="flex items-start gap-2 rounded-2xl bg-paper p-4 text-paper-foreground">
              <div className="min-w-0 flex-1">
                <p className="break-words text-xl font-bold">{prova.nome}</p>
                <p>Aluno: {prova.aluno}</p>
                <p>Dia: {dataEscrita(prova.data_prova)}</p>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Apagar prova ${prova.nome}`} className="shrink-0 text-destructive" onClick={() => setExcluindo({ id: prova.id, nome: prova.nome })}><Trash2 /></Button>
            </div>
          ))}
        </section>
      </div>
      {excluindo ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-5" role="dialog" aria-modal="true" aria-label="Confirmar exclusão da prova"><div className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
        <h2 className="font-display text-3xl">Tem certeza que quer apagar esta prova?</h2>
        <p className="font-bold">{excluindo.nome}</p>
        <div className="grid grid-cols-2 gap-2"><Button variant="destructive" size="lg" disabled={apagando} onClick={confirmarExclusao}>SIM</Button><Button variant="outline" size="lg" disabled={apagando} onClick={() => setExcluindo(null)}>NÃO</Button></div>
      </div></div> : null}
    </main>
  );
}
