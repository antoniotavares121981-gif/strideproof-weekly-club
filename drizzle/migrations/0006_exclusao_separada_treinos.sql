ALTER TABLE public.treinos_feitos
  ADD COLUMN oculto_professor_em timestamptz,
  ADD COLUMN oculto_aluno_em timestamptz;

CREATE INDEX treinos_feitos_visivel_professor_idx ON public.treinos_feitos (aluno_id, semana, created_at DESC) WHERE oculto_professor_em IS NULL;
CREATE INDEX treinos_feitos_visivel_aluno_idx ON public.treinos_feitos (aluno_id, semana, created_at DESC) WHERE oculto_aluno_em IS NULL;