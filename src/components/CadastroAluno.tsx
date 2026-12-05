import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cadastrarAlunoPeloLink } from "@/lib/assessoria.functions";
import { numeroValido } from "@/lib/envios";
import { reduzirImagem } from "@/lib/imagem";

export function CadastroAluno({ token, nome, whatsapp, foto: fotoInicial }: { token: string; nome: string; whatsapp: string; foto: string | null }) {
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState({ nome, whatsapp });
  const [foto, setFoto] = useState<string | null>(fotoInicial);
  const [salvando, setSalvando] = useState(false);
  const bloqueio = useRef(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const cadastrar = useServerFn(cadastrarAlunoPeloLink);
  const qc = useQueryClient();

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const imagem = e.target.files?.[0];
    if (!imagem) return;
    try { setFoto(await reduzirImagem(imagem, 640, 0.78)); }
    catch (erro) { toast.error(erro instanceof Error ? erro.message : "Não deu para abrir a foto."); }
    e.target.value = "";
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (bloqueio.current) return;
    if (!form.nome.trim()) { toast.error("Coloque seu nome."); return; }
    if (!numeroValido(form.whatsapp)) { toast.error("Coloque seu telefone com DDD."); return; }
    bloqueio.current = true;
    setSalvando(true);
    try {
      await cadastrar({ data: { token, ...form, foto } });
      toast.success("Cadastro feito! Seus treinos foram liberados.");
      await qc.invalidateQueries({ queryKey: ["meu", token] });
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : "Não deu para salvar. Tente de novo.");
    } finally {
      bloqueio.current = false;
      setSalvando(false);
    }
  }

  if (!aberto) return <main className="mx-auto max-w-md px-5 pt-10"><Button variant="hero" size="xl" className="h-auto min-h-24 w-full whitespace-normal text-2xl" onClick={() => setAberto(true)}><UserCheck /> FAZER MEU CADASTRO</Button></main>;

  return <main className="mx-auto max-w-md px-5 pt-6">
    <form onSubmit={salvar} className="space-y-4 rounded-2xl bg-secondary p-4">
      <h1 className="font-display text-4xl">MEU CADASTRO</h1>
      <div className="space-y-1"><Label htmlFor="cadastro-nome">SEU NOME</Label><Input id="cadastro-nome" autoComplete="name" maxLength={50} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="h-16 text-xl" /></div>
      <div className="space-y-1"><Label htmlFor="cadastro-telefone">SEU TELEFONE COM DDD</Label><Input id="cadastro-telefone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="h-16 text-xl" /></div>
      <input ref={arquivo} type="file" accept="image/*" className="hidden" aria-label="Foto opcional do cadastro" onChange={escolherFoto} />
      <Button type="button" variant="outline" size="xl" className="h-auto min-h-16 w-full whitespace-normal" onClick={() => arquivo.current?.click()}><Camera /> ADICIONAR FOTO (OPCIONAL)</Button>
      {foto ? <img src={foto} alt="Sua foto de perfil" className="mx-auto h-32 w-32 rounded-2xl object-cover" /> : null}
      <Button type="submit" variant="hero" size="xl" className="h-auto min-h-20 w-full whitespace-normal" disabled={salvando}>{salvando ? "SALVANDO..." : "SALVAR E VER MEUS TREINOS"}</Button>
    </form>
  </main>;
}
