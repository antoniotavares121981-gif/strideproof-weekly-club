import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { revisarHermes } from "@/lib/assessoria.functions";
import { avaliacaoLiberada } from "@/lib/semanas";
import type { Feito } from "@/lib/treino";
import { Button } from "@/components/ui/button";
import { AvaliacaoHermes } from "@/components/Hermes";

/** Professor confere a avaliação completa antes de liberar para o aluno. */
export function RevisaoHermes({ feito, nome }: { feito: Omit<Feito, "foto">; nome: string }) {
  const [agora, setAgora] = useState(() => Date.now());
  const [ocupado, setOcupado] = useState(false);
  const revisar = useServerFn(revisarHermes);
  const qc = useQueryClient();
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  async function enviar() {
    if (ocupado) return;
    setOcupado(true);
    try {
      await revisar({ data: { id: feito.id, acao: "agora" } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["aluno"] }), qc.invalidateQueries({ queryKey: ["novidades-professor"] })]);
      toast.success("Avaliação enviada para o aluno.");
    }
    catch { toast.error("Não deu para enviar o resultado."); }
    finally { setOcupado(false); }
  }
  if (!feito.avaliacao) return null;
  const liberada = avaliacaoLiberada(feito, new Date(agora));
  // Depois do envio, a conferência some somente do professor; o aluno conserva a avaliação.
  if (liberada) return null;
  const domingo = feito.dia === "DOMINGO";
  return <section aria-label={`Conferir avaliação de ${nome}`} style={{ fontFamily: "Arial, Helvetica, sans-serif" }} className="space-y-3 rounded-2xl bg-paper p-4 text-paper-foreground text-base leading-relaxed">
    <p className="text-xl font-bold">{nome}</p>
    <p>Data: {new Date(feito.created_at).toLocaleString("pt-BR", { timeZone: "America/Bahia" })} — {feito.dia}</p>
    <p>Distância: {feito.km.replace(".", ",")} km</p>
    <p>Tempo: {feito.tempo}</p>
    <p>Ritmo: {feito.pace} /km</p>
    <AvaliacaoHermes avaliacao={feito.avaliacao} letraNormal />
    <p>Confira a avaliação. O aluno ainda não recebeu.</p>
    {domingo ? <p className="font-bold">Será enviada automaticamente domingo, a partir das 22h.</p> : <Button variant="hero" size="xl" style={{ fontFamily: "Arial, Helvetica, sans-serif" }} className="h-auto min-h-16 w-full whitespace-normal text-base tracking-normal" disabled={ocupado} onClick={enviar}>{ocupado ? "ENVIANDO..." : "ENVIAR AVALIAÇÃO AO ALUNO"}</Button>}
  </section>;
}
