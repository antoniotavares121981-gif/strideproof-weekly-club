import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, CheckCircle2, ChevronRight, LoaderCircle, Pencil, Trophy } from "lucide-react";
import { useState } from "react";

import { AvaliacaoAluno } from "@/components/AvaliacaoAluno";
import { CadastroAluno } from "@/components/CadastroAluno";
import { ExcluirTreino } from "@/components/ExcluirTreino";
import { SalvarTelaInicial } from "@/components/SalvarTelaInicial";
import { ControleSemana } from "@/components/Semana";
import { Button } from "@/components/ui/button";
import { treinoDoAluno } from "@/lib/assessoria.functions";
import { diaVazio, resumoDia } from "@/lib/treino";
import { totalDistanciaSemana, totalTempoSemana } from "@/lib/tempo";
import { useAvisoMudanca } from "@/hooks/use-aviso-mudanca";

export const Route = createFileRoute("/a/$token/")({
  head: ({ params }) => ({
    links: [
      { rel: "manifest", href: `/api/public/manifest/${params.token}` },
      { rel: "apple-touch-icon", href: "/icone-180.png" },
    ],
    meta: [
      { title: "Meu treino — Assessoria de Corrida" },
      { name: "description", content: "Seu treino da semana enviado pelo professor." },
      { property: "og:title", content: "Meu treino — Assessoria de Corrida" },
      { property: "og:description", content: "Seu treino da semana enviado pelo professor." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Meu Treino" },
    ],
  }),
  component: MeuTreino,
});

function MeuTreino() {
  const { token } = Route.useParams();
  const buscar = useServerFn(treinoDoAluno);
  const [semana, setSemana] = useState<string | undefined>();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["meu", token, semana],
    queryFn: () => buscar({ data: { token, semana } }),
    refetchInterval: 3000,
    retry: 1,
  });
  useAvisoMudanca(data?.semana, data?.enviado_em, "Novo treino", { descricao: "O professor mandou um treino novo pra você.", abrir: () => document.getElementById("dias-semana")?.scrollIntoView({ behavior: "smooth" }), guardarEm: `treino-visto-${token}` });
  const avaliacoes = data?.feitos.filter((f) => f.avaliacao).map((f) => `${f.id}:${f.avaliacao?.em}`).join("|") || null;
  useAvisoMudanca(data?.semana, avaliacoes, "O professor liberou uma nova avaliação do Hermes.");

  if (isError && !data) return <div className="space-y-3 p-6"><p className="text-muted-foreground">Não deu pra abrir seu treino agora.</p><Button onClick={() => refetch()}>TENTAR DE NOVO</Button></div>;
  if (isPending) return <p className="p-6 text-muted-foreground">Carregando...</p>;
  if (!data) return <p className="p-6 text-muted-foreground">Link inválido. Peça um novo link ao professor.</p>;
  if (data.cadastroPendente) return <CadastroAluno token={token} nome={data.nome} whatsapp={data.whatsapp} foto={data.foto} />;

  const diasComTreino = data.plano?.map((dia, indice) => ({ dia, indice })).filter(({ dia }) => !dia.descanso && !diaVazio(dia)) ?? [];

  return (
    <main className="mx-auto max-w-md space-y-5 px-5 pb-8 pt-6">
      <Button variant="hero" size="xl" className="h-auto min-h-20 w-full whitespace-normal text-2xl" onClick={() => document.getElementById("dias-semana")?.scrollIntoView({ behavior: "smooth" })}><CalendarDays /> VER TREINO DA SEMANA</Button>
      <div className="flex items-center gap-3">
        {data.foto ? <img src={data.foto} alt={`Foto de ${data.nome}`} className="h-16 w-16 rounded-2xl object-cover" /> : null}
        <div className="min-w-0">
          <p className="font-display text-lg text-primary">MEU TREINO</p>
          <h1 className="break-words text-5xl leading-none text-foreground">OLÁ, {data.nome.toUpperCase()}</h1>
          
        </div>
      </div>
      <SalvarTelaInicial />
      <ControleSemana semana={data.semana} atual={data.atual} mudar={setSemana} historico={data.historico} />
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-4 font-bold">
        <p>KM TOTAL: {totalDistanciaSemana(data.feitos)}</p>
        <p>TEMPO TOTAL: {totalTempoSemana(data.feitos)}</p>
      </div>
      <div className="border-l-2 border-primary pl-4"><p className="font-display text-xl">TEMA DA SEMANA</p><h2 className="font-display text-4xl">{data.tema || "Sem tema definido"}</h2></div>
      {!data.plano ? (
        <p className="rounded-2xl bg-secondary p-4 text-secondary-foreground">O professor ainda não mandou seu treino. Aguarde.</p>
      ) : diasComTreino.length === 0 ? (
        <p className="rounded-2xl bg-secondary p-4 text-secondary-foreground">Nenhum treino marcado nesta semana.</p>
      ) : (
        <ul id="dias-semana" className="space-y-4">
          {diasComTreino.map(({ dia: d, indice: i }) => {
            const feito = data.feitos.find((f) => f.dia_index === i);
            return (
              <li key={i}>
                <Link to="/a/$token/$dia" params={{ token, dia: String(i) }} search={{ semana: data.semana }} className="flex min-h-24 items-center justify-between rounded-2xl bg-paper p-4 text-paper-foreground shadow-card">
                  <span>
                    <span className="block font-display text-3xl leading-none">{d.dia}{d.tipo ? ` — ${d.tipo}` : ""}</span>
                    <span className="block break-words text-lg font-bold">{resumoDia(d)}</span>
                    {!feito ? <span className="mt-1 block text-sm font-bold">NÃO FEITO</span> : null}
                    {feito ? <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-success px-3 py-1 text-xs font-bold text-success-foreground"><CheckCircle2 className="h-4 w-4" /> ENVIADO</span> : null}
                  </span>
                  <ChevronRight className="shrink-0" />
                </Link>
                <Button asChild variant="hero" size="xl" className="mt-2 h-auto min-h-16 w-full whitespace-normal text-lg"><Link to="/a/$token/$dia" params={{ token, dia: String(i) }} search={{ semana: data.semana }}>ABRIR TREINO NO APLICATIVO</Link></Button>
                {feito && !feito.avaliacao ? <p role="status" className="flex items-center gap-2 py-3 font-bold"><LoaderCircle className="h-6 w-6 shrink-0 animate-spin" /> 🤖 Hermes está analisando seu treino...</p> : null}
                {feito?.avaliacao ? <div className="mt-2"><AvaliacaoAluno id={feito.id} token={token} avaliacao={feito.avaliacao} /></div> : null}
                {feito ? <div className="mt-2 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                  <Button asChild variant="outline" size="lg" className="h-auto min-h-14 whitespace-normal"><Link to="/a/$token/$dia" params={{ token, dia: String(i) }} search={{ semana: data.semana }}><Pencil /> CORRIGIR TREINO</Link></Button>
                  <ExcluirTreino id={feito.id} token={token} />
                </div> : null}
              </li>
            );
          })}
        </ul>
      )}
      <section aria-labelledby="titulo-provas" className="space-y-3">
        <h2 id="titulo-provas" className="flex items-center gap-2 font-display text-3xl"><Trophy /> SUAS PROVAS</h2>
        {data.provas.length === 0 ? <p className="rounded-2xl bg-secondary p-4">Nenhuma prova marcada pelo professor.</p> : data.provas.map((prova) => (
          <div key={prova.id} className="rounded-2xl bg-paper p-4 text-paper-foreground">
            <p className="text-xl font-bold">{prova.nome}</p>
            <p>Dia: {new Date(`${prova.data_prova}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC" })}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
