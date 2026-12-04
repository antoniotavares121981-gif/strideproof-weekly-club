ALTER TABLE public.alunos
  ADD COLUMN cadastro_em timestamp with time zone,
  ADD COLUMN foto text;

COMMENT ON COLUMN public.alunos.cadastro_em IS 'Confirmação do próprio aluno pelo link secreto; libera a visualização dos treinos.';
COMMENT ON COLUMN public.alunos.foto IS 'Foto de perfil opcional enviada pelo aluno no cadastro.';

ALTER TABLE public.treinos_feitos
  ADD COLUMN atualizado_em timestamp with time zone;

COMMENT ON COLUMN public.treinos_feitos.atualizado_em IS 'Última correção feita pelo aluno; usada para avisos dentro do aplicativo.';