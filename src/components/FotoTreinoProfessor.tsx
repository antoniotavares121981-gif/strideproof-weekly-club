import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { fotoTreinoProfessor } from "@/lib/assessoria.functions";

export function FotoTreinoProfessor({ id, dia }: { id: string; dia: string }) {
  const buscar = useServerFn(fotoTreinoProfessor);
  const { data: foto, isPending } = useQuery({
    queryKey: ["foto-treino-professor", id],
    queryFn: () => buscar({ data: { id } }),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
  if (isPending) return <p className="mt-2 text-sm text-paper-muted">Carregando foto...</p>;
  if (!foto) return <p className="mt-2 text-sm text-paper-muted">Sem foto.</p>;
  return <img src={foto} alt={`Foto das parciais de ${dia}`} className="mt-3 w-full rounded-xl" loading="lazy" />;
}
