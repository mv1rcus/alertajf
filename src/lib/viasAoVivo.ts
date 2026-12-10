/** Vias interditadas ao vivo em JF: lê a API pública da PJF em Alerta (fonte Waze, CORS aberto)
 * e cai para o espelho na branch "dados" (workflow a cada 10 min) quando a PJF falha
 * (certificado TLS deles estava vencido em 10/12/2026). */
export type ViaAoVivo = { id: string; rua: string; lat: number; lon: number; desde: number | null };
export type RespostaVias = { vias: ViaAoVivo[]; diretoDaPjf: boolean; atualizadoEm: string | null };

const URL_PJF = "https://alerta.pjf.mg.gov.br/api/waze-feed.php?tipo=interditadas";
const URL_ESPELHO = "https://raw.githubusercontent.com/mv1rcus/alertajf/dados/vias-ao-vivo.json";

function viaValida(v: unknown): v is ViaAoVivo {
  const x = v as ViaAoVivo;
  return typeof x?.id === "string" && typeof x?.rua === "string" && Number.isFinite(x?.lat) && Number.isFinite(x?.lon);
}

/** Deduplica e valida o formato cru do feed Waze da PJF. */
function parseFeedPjf(d: unknown): ViaAoVivo[] {
  const raw = (d as { alerts?: unknown[] })?.alerts;
  const alerts = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
  const vistos = new Set<string>();
  const out: ViaAoVivo[] = [];
  for (const a of alerts) {
    if (a["type"] !== "ROAD_CLOSED") continue;
    const city = a["city"];
    if (typeof city === "string" && city !== "Juiz de Fora") continue;
    const loc = a["location"] as { x?: unknown; y?: unknown } | undefined;
    const lat = Number(loc?.["y"]), lon = Number(loc?.["x"]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const street = a["street"];
    const rua = typeof street === "string" && street.trim() ? street.trim() : "Via não identificada";
    const uuid = a["uuid"];
    const id = typeof uuid === "string" ? uuid : `${rua}-${lat},${lon}`;
    if (vistos.has(id)) continue;
    vistos.add(id);
    const pub = a["pubMillis"];
    out.push({ id, rua, lat, lon, desde: Number.isSafeInteger(pub) ? (pub as number) : null });
  }
  return out;
}

export async function buscarViasAoVivo(): Promise<RespostaVias> {
  // 1) Direto da PJF: mais fresco (5 min). Hoje falha no navegador pelo certificado vencido deles.
  try {
    const r = await fetch(URL_PJF, { signal: AbortSignal.timeout(12000), cache: "no-store" });
    if (r.ok) return { vias: parseFeedPjf(await r.json()), diretoDaPjf: true, atualizadoEm: new Date().toISOString() };
  } catch { /* cai no espelho */ }
  // 2) Espelho nosso (branch dados), atraso de até ~10 min.
  const r = await fetch(`${URL_ESPELHO}?t=${Math.floor(Date.now() / 60000)}`, { signal: AbortSignal.timeout(12000), cache: "no-store" });
  if (!r.ok) throw new Error(`Vias ao vivo ${r.status}`);
  const d = (await r.json()) as { vias?: unknown[]; consultado_em?: unknown };
  const consultadoEm = typeof d?.consultado_em === "string" ? d.consultado_em : null;
  // Espelho parado há mais de 2h não vale: via já liberada não pode virar pin fantasma.
  const ts = consultadoEm ? Date.parse(consultadoEm) : NaN;
  if (Number.isNaN(ts) || Date.now() - ts > 2 * 3600 * 1000) throw new Error("Espelho de vias desatualizado");
  const vias = (Array.isArray(d?.vias) ? d.vias : []).filter(viaValida);
  return { vias, diretoDaPjf: false, atualizadoEm: consultadoEm };
}
