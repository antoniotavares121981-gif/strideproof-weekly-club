import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function TopoPagina({ voltar, titulo, subtitulo, acoes }: { voltar?: ReactNode | true; titulo: ReactNode; subtitulo?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="mb-4 flex items-center gap-3 bg-primary px-5 pt-6 pb-4 text-primary-foreground">
      {voltar === true ? (
        <button type="button" onClick={() => history.back()} aria-label="Voltar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
      ) : (
        voltar
      )}
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-4xl">{titulo}</h1>
        {subtitulo ? <p className="break-words text-sm">{subtitulo}</p> : null}
      </div>
      {acoes ? <div className="flex shrink-0 items-center gap-2">{acoes}</div> : null}
    </header>
  );
}

export function BotaoVoltar({ to }: { to: "/" | "/alunos" }) {
  return (
    <Link to={to} aria-label="Voltar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
      <ArrowLeft className="h-5 w-5" />
    </Link>
  );
}

export function BotaoVoltarAluno({ token }: { token: string }) {
  return (
    <Link to="/a/$token" params={{ token }} aria-label="Voltar para a tela do aluno" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
      <ArrowLeft className="h-5 w-5" />
    </Link>
  );
}
