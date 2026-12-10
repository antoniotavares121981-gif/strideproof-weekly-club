ALTER TABLE public.treinos_feitos
  ADD COLUMN avaliacao_vista_em timestamptz;

CREATE TABLE public.provas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  data_prova date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.provas TO service_role;

ALTER TABLE public.provas ENABLE ROW LEVEL SECURITY;

CREATE INDEX provas_aluno_data_idx ON public.provas (aluno_id, data_prova);
CREATE INDEX treinos_feitos_avaliacao_vista_idx ON public.treinos_feitos (avaliacao_vista_em) WHERE avaliacao_vista_em IS NOT NULL;