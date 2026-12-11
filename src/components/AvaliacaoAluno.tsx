import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";

import { AvaliacaoHermes } from "@/components/Hermes";
import { marcarAvaliacaoVista } from "@/lib/assessoria.functions";
import type { AvaliacaoSalva } from "@/lib/treino";

/** Mostra a avaliação liberada e avisa ao professor que o aluno realmente a abriu. */
export function AvaliacaoAluno({ id, token, avaliacao, dia }: { id: string; token: string; avaliacao: AvaliacaoSalva; dia: string }) {
  const marcar = useServerFn(marcarAvaliacaoVista);
  const registrado = useRef("");
  const chave = `${id}:${avaliacao.em}`;
  useEffect(() => {
    if (registrado.current === chave) return;
    registrado.current = chave;
    void marcar({ data: { id, token } }).catch(() => {
      registrado.current = "";
    });
  }, [chave, id, marcar, token]);
  return <div className="space-y-3">{dia !== "DOMINGO" ? <p role="status" className="rounded-xl bg-success p-3 font-bold text-success-foreground">Pronto, professor viu o seu treino.</p> : null}<AvaliacaoHermes avaliacao={avaliacao} /></div>;
}
