import { BAIRROS, type Bairro } from "@/lib/bairros";

/*
 * Papai Noel no mapa (tema de Natal). Até 24/12 ele fica parado no Polo Norte;
 * no dia 25 (horário de Brasília) ele está em Juiz de Fora entregando bairro a bairro.
 * Some junto com o tema de Natal (ver src/lib/tema.ts).
 */
export const POLO_NORTE: [number, number] = [81, 0];
const INICIO = Date.parse("2026-12-25T00:00:00-03:00");
const FIM = Date.parse("2026-12-26T00:00:00-03:00");

/** Rota fixa: começa no bairro mais ao norte e vai sempre para o vizinho mais próximo. */
function montarRota(): Bairro[] {
  const sobra = [...BAIRROS];
  let atual = sobra.reduce((a, b) => (b.lat > a.lat ? b : a));
  const rota = [atual];
  sobra.splice(sobra.indexOf(atual), 1);
  while (sobra.length) {
    const ref = atual;
    atual = sobra.reduce((a, b) => (Math.hypot(b.lat - ref.lat, b.lon - ref.lon) < Math.hypot(a.lat - ref.lat, a.lon - ref.lon) ? b : a));
    rota.push(atual);
    sobra.splice(sobra.indexOf(atual), 1);
  }
  return rota;
}
export const ROTA = montarRota();

export type EstadoNoel =
  | { fase: "polo"; pos: [number, number]; dias: number; texto: string }
  | { fase: "jf"; pos: [number, number]; entregues: Bairro[]; atual: Bairro; texto: string };

export function estadoNoel(agora = Date.now()): EstadoNoel {
  if (agora < INICIO) {
    const dias = Math.ceil((INICIO - agora) / 864e5);
    return { fase: "polo", pos: POLO_NORTE, dias, texto: `Papai Noel e a Mamãe Noel estão no Polo Norte, com os presentes. Ele chega em Juiz de Fora no Natal: ${dias === 1 ? "falta 1 dia" : `faltam ${dias} dias`}.` };
  }
  const f = Math.min(0.9999, Math.max(0, (agora - INICIO) / (FIM - INICIO)));
  const n = Math.floor(f * ROTA.length);
  const atual = ROTA[n]!;
  return { fase: "jf", pos: [atual.lat, atual.lon], entregues: ROTA.slice(0, n), atual, texto: `Papai Noel está em JF! Já entregou presentes em ${n} de ${ROTA.length} bairros. Agora: ${atual.nome}.` };
}
/** Depois do dia 25 o Papai Noel volta pra casa. */
export const noelNoMapa = (agora = Date.now()) => agora < FIM;
