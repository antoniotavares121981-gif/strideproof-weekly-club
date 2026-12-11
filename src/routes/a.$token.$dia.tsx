import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Camera, LoaderCircle, Pencil, Send, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AvaliacaoAluno } from "@/components/AvaliacaoAluno";
import { CadastroAluno } from "@/components/CadastroAluno";
import { ExcluirTreino } from "@/components/ExcluirTreino";
import { BotaoVoltarAluno, TopoPagina } from "@/components/TopoPagina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { corrigirFeito, enviarFeito, fotoTreinoAluno, treinoDoAluno } from "@/lib/assessoria.functions";
import { reduzirImagem } from "@/lib/imagem";
import { diaVazio, textoTreino } from "@/lib/treino";
import { paceAutomatico, totalDistanciaSemana, totalTempoSemana } from "@/lib/tempo";
import { useAvisoMudanca } from "@/hooks/use-aviso-mudanca";

export const Route = createFileRoute("/a/$token/$dia")({
  head: () => ({
    meta: [
      { title: "Treino do dia — Assessoria de Corrida" },
      { name: "description", content: "Detalhes do treino do dia e registro do treino feito." },
      { property: "og:title", content: "Treino do dia — Assessoria de Corrida" },
      { property: "og:description", content: "Detalhes do treino do dia e registro do treino feito." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { semana?: string | undefined } => ({ semana: typeof s["semana"] === "string" ? s["semana"] : undefined }),
  component: TreinoDia,
});

function TreinoDia() {
  const { token, dia } = Route.useParams();
  const i = Number(dia);
  const { semana } = Route.useSearch();
  const qc = useQueryClient();
  const buscar = useServerFn(treinoDoAluno);
  const enviar = useServerFn(enviarFeito);
  const corrigir = useServerFn(corrigirFeito);
  const buscarFoto = useServerFn(fotoTreinoAluno);
  const { data, isLoading } = useQuery({
    queryKey: ["meu", token, semana],
    queryFn: () => buscar({ data: { token, semana } }),
    refetchInterval: 3000,
    retry: 1,
  });
  const [campos, setCampos] = useState({ km: "", tempo: "" });
  const f = { ...campos, pace: paceAutomatico(campos.km, campos.tempo) };
  const [notas, setNotas] = useState({ onde_errei: "", onde_acertei: "" });
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [editando, setEditando] = useState(false);
  const [carregandoFoto, setCarregandoFoto] = useState(false);
  const envioEmCurso = useRef(false);
  const resultado = useRef<HTMLDivElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const avaliacaoAtual = data?.feitos.find((x) => x.dia_index === i)?.avaliacao;
  useAvisoMudanca(data?.semana, avaliacaoAtual ? `${avaliacaoAtual.em}` : null, "Sua avaliação do Hermes chegou.");

  if (isLoading) return <p className="p-6 text-muted-foreground">Carregando...</p>;
  if (!data) return <p className="p-6 text-muted-foreground">Link inválido. Peça um novo link ao professor.</p>;
  if (data.cadastroPendente) return <CadastroAluno token={token} nome={data.nome} whatsapp={data.whatsapp} foto={data.foto} />;
  const d = data.plano?.[i];
  if (!d || d.descanso || diaVazio(d)) return <p className="p-6 text-muted-foreground">Treino não encontrado.</p>;
  const feito = data.feitos.find((x) => x.dia_index === i);
  const avaliacao = feito?.avaliacao;

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const a = e.target.files?.[0];
    if (!a) return;
    try { setFoto(await reduzirImagem(a)); } catch (err) { toast.error((err as Error).message); }
    e.target.value = "";
  }

  async function iniciarCorrecao() {
    if (!feito) return;
    setCampos({ km: feito.km, tempo: feito.tempo });
    setNotas({ onde_errei: feito.onde_errei ?? "", onde_acertei: feito.onde_acertei ?? "" });
    setFoto(null);
    setEditando(true);
    setCarregandoFoto(true);
    try { setFoto(await buscarFoto({ data: { id: feito.id, token } })); }
    catch { toast.error("Não deu para carregar a foto atual. Tire outra foto para corrigir."); }
    finally { setCarregandoFoto(false); }
  }

  async function mandar(e: React.FormEvent) {
    e.preventDefault();
    if (envioEmCurso.current) return;
    if (!f.km.trim() || !f.tempo.trim() || !f.pace || !foto) {
      toast.error("Preencha KM, tempo, pace e tire a foto das parciais.");
      return;
    }
    envioEmCurso.current = true;
    setEnviando(true);
    try {
      const registro = { token, semana: data?.semana, dia_index: i, ...f, ...notas, foto };
      if (editando && feito) await corrigir({ data: { id: feito.id, ...registro } });
      else await enviar({ data: registro });
      setEnviado(true);
      setEditando(false);
      toast.success(editando ? "Treino corrigido e enviado para o professor!" : "Treino salvo e enviado para o professor!");
      await qc.invalidateQueries({ queryKey: ["meu", token] });
      requestAnimationFrame(() => resultado.current?.scrollIntoView({ behavior: "auto", block: "start" }));
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : "Não deu pra enviar. Tente de novo.");
    } finally {
      envioEmCurso.current = false;
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto max-w-md pb-8">
      <TopoPagina voltar={<BotaoVoltarAluno token={token} />} titulo={d.dia} subtitulo={data.nome} />
      <div className="space-y-4 px-5">
        <section className="rounded-2xl bg-paper p-4 text-paper-foreground shadow-card">
          <p className="text-sm font-bold text-paper-muted">O QUE VOCÊ TEM QUE FAZER</p>
          <p className="break-words font-display text-4xl leading-none">{textoTreino(d.km)}</p>
          {d.tempo ? <p className="text-xl font-bold">Tempo: {d.tempo}</p> : null}
          <p className="text-xl font-bold">Pace: {d.pace} /km</p>
          {d.detalhes ? <p className="mt-2 whitespace-pre-line break-words">{d.detalhes}</p> : null}
        </section>
        {avaliacao && feito && !editando ? <div ref={resultado} aria-live="polite"><AvaliacaoAluno id={feito.id} token={token} dia={feito.dia} avaliacao={avaliacao} /></div> : null}

        {feito && !avaliacao ? <p role="status" className="flex items-center gap-2 text-lg font-bold"><LoaderCircle className="h-6 w-6 shrink-0 animate-spin" /> 🤖 Hermes está analisando seu treino...</p> : null}
        {feito && !editando ? <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
          <Button type="button" variant="hero" size="lg" className="h-auto min-h-14 whitespace-normal" onClick={iniciarCorrecao}><Pencil /> CORRIGIR TREINO</Button>
          <ExcluirTreino id={feito.id} token={token} />
        </div> : null}
        {(!feito && !enviado || editando) && data.semana === data.atual ? <form onSubmit={mandar} className="space-y-3 rounded-2xl bg-secondary p-4">
          <p className="font-display text-4xl text-secondary-foreground">{editando ? "CORRIGIR TREINO FEITO" : "REGISTRAR TREINO FEITO"}</p>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-3">
            {(["km", "tempo", "pace"] as const).map((c) => (
              <div key={c} className="space-y-1">
                <Label htmlFor={c}>{c === "km" ? "KM" : c === "tempo" ? "TEMPO" : "PACE (AUTOMÁTICO)"}</Label>
                <Input
                  id={c}
                  inputMode={c === "km" ? "decimal" : "text"}
                  maxLength={10}
                  value={f[c]}
                  readOnly={c === "pace"}
                  onChange={(e) => { if (c !== "pace") setCampos((atual) => ({ ...atual, [c]: e.target.value })); }}
                  className="h-16 text-2xl font-semibold"
                />
              </div>
            ))}
          </div>
          <div role="status" className="grid grid-cols-1 gap-1 font-semibold min-[380px]:grid-cols-2">
            <p>KM TOTAL: {totalDistanciaSemana(data.feitos, { dia: d.dia, km: f.km })}</p>
            <p>TEMPO TOTAL: {totalTempoSemana(data.feitos, { dia: d.dia, tempo: f.tempo })}</p>
          </div>
          {(["onde_acertei", "onde_errei"] as const).map((c) => (
            <div key={c} className="space-y-1">
              <Label htmlFor={c} className="text-lg">{c === "onde_acertei" ? "Onde eu acertei" : "Onde eu errei"}</Label>
              <Textarea id={c} maxLength={1000} value={notas[c]} onChange={(e) => setNotas({ ...notas, [c]: e.target.value })} />
            </div>
          ))}
          <input ref={arquivo} type="file" accept="image/*" className="hidden" onChange={escolherFoto} aria-label="Foto das parciais" />
          <Button type="button" variant="outline" size="xl" className="h-auto min-h-20 w-full whitespace-normal text-xl" onClick={() => arquivo.current?.click()}>
            <Camera className="h-7 w-7 shrink-0" /> {foto ? "TROCAR FOTO DA GALERIA" : "FOTO DA GALERIA"}
          </Button>
          {carregandoFoto ? <p role="status">Carregando foto atual...</p> : null}
          {foto ? (
            <div className="relative">
              <img src={foto} alt="Foto das parciais" className="w-full rounded-xl" />
              <Button type="button" variant="outline" size="icon" aria-label="Tirar foto" onClick={() => setFoto(null)} className="absolute right-2 top-2 rounded-full bg-background p-2 text-foreground">
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
          {enviando ? <p role="status" className="flex items-center gap-2 font-bold"><LoaderCircle className="h-6 w-6 animate-spin" /> Procurando pra quem enviar...</p> : null}
          <Button type="submit" variant="hero" size="xl" disabled={enviando || carregandoFoto || !f.km.trim() || !f.tempo.trim() || !f.pace || !foto} className="h-auto min-h-20 w-full whitespace-normal py-4 text-center text-xl disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">
            <Send className="h-6 w-6 shrink-0" /> {enviando ? "ENVIANDO..." : editando ? "CORRIGIR ESSE DIA" : "ENVIAR ESSE DIA"}
          </Button>
          {editando ? <Button type="button" variant="outline" className="w-full" onClick={() => setEditando(false)}>CANCELAR CORREÇÃO</Button> : null}
        </form> : null}
      </div>
    </main>
  );
}
