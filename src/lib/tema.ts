/*
 * Tema de Natal (temporário). ÚNICO PONTO DE LIGA/DESLIGA:
 * troque NATAL_LIGADO para false (ou deixe true: ele desliga sozinho depois de NATAL_ATE).
 * Desligado, o site fica exatamente como era: nada do tema é renderizado.
 * Para remover de vez: apague este arquivo, src/components/NatalTema.tsx e as linhas marcadas "NATAL" em src/routes/index.tsx.
 */
export const NATAL_LIGADO = true;
export const NATAL_ATE = "2027-01-06T23:59:59-03:00";
export const temaNatalAtivo = () => NATAL_LIGADO && Date.now() <= Date.parse(NATAL_ATE);
