import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { revisarHermes } from "@/lib/assessoria.functions";
import { avaliacaoLiberada } from "@/lib/semanas";
import type { Feito } from "@/lib/treino";
import { Button } from "@/components/ui/button";
import { AvaliacaoHermes } from "@/components/Hermes";

/** Só visualizar o cartão no professor libera a avaliação, exceto o horário de domingo. */
export function RevisaoHermes({ feito, nome }: { feito: Omit<Feito, "foto">; nome: string }) {
  const [agora, setAgora] = useState(() => Date.now());
  const [ocupado, setOcupado] = useState(false);
  const revisar = useServerFn(revisarHermes);
  const qc = useQueryClient();
  const cartao = useRef<HTMLElement>(null);
  const emCurso = useRef(false);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const elemento = cartao.current;
    if (!elemento || !feito.avaliacao || avaliacaoLiberada(feito) || feito.dia === "DOMINGO") return;
    const observer = new IntersectionObserver(([entrada]) => {
      if (entrada?.isIntersecting) {
        observer.disconnect();
        void enviar();
      }
    }, { threshold: 0.1 });
    observer.observe(elemento);
    return () => observer.disconnect();
  }, [feito.id, feito.avaliacao?.em, feito.revisado_em, feito.liberar_em, feito.envio_cancelado]);
  async function enviar() {
    if (emCurso.current) return;
    emCurso.current = true;
    setFalhou(false);
    setOcupado(true);
    try {
      await revisar({ data: { id: feito.id, acao: "abrir" } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["aluno"] }), qc.invalidateQueries({ queryKey: ["novidades-professor"] })]);
      toast.success("Avaliação enviada para o aluno.");
    }
    catch { setFalhou(true); toast.error("Não deu para enviar o resultado. Tente de novo."); }
    finally { emCurso.current = false; setOcupado(false); }
  }
  if (!feito.avaliacao) return null;
  const liberada = avaliacaoLiberada(feito, new Date(agora));
  // Depois do envio, a conferência some somente do professor; o aluno conserva a avaliação.
  if (liberada) return null;
  const domingo = feito.dia === "DOMINGO";
  return <section ref={cartao} aria-label={`Conferir avaliação de ${nome}`} style={{ fontFamily: "Arial, Helvetica, sans-serif" }} className="space-y-3 rounded-2xl bg-paper p-4 text-paper-foreground text-base leading-relaxed">
    <p className="text-xl font-bold">{nome}</p>
    <p>Data: {new Date(feito.created_at).toLocaleString("pt-BR", { timeZone: "America/Bahia" })} — {feito.dia}</p>
    <p>Distância: {feito.km.replace(".", ",")} km</p>
    <p>Tempo: {feito.tempo}</p>
    <p>Ritmo: {feito.pace} /km</p>
    <AvaliacaoHermes avaliacao={feito.avaliacao} letraNormal />
    {domingo ? <p className="font-bold">Será enviada automaticamente domingo, a partir das 22h.</p> : falhou ? <Button variant="hero" size="xl" disabled={ocupado} onClick={enviar}>TENTAR ENVIAR NOVAMENTE</Button> : <p role="status">{ocupado ? "Enviando a avaliação ao aluno..." : "Ao visualizar este treino, a avaliação é enviada automaticamente ao aluno."}</p>}
  </section>;
}
