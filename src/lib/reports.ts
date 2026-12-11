// Only the public project URL and publishable key belong here. No service_role key.
import { projectUrl, publishableKey } from './reports-config';
export type ReportMedia = { path: string; kind: 'image'|'video'; credit?: string };
export type CommunityReport = { id: string; street: string; neighborhood: string; kind: 'alagamento'|'interdicao'|'deslizamento'|'sem_luz'; description: string; lat: number; lng: number; observed_at: string; expires_at: string; status: 'community'; source: 'citizen'; seen_count: number; view_count?: number; media?: ReportMedia[] };
type Session = { access_token: string; refresh_token: string; expires_at: number };
const storageKey = 'alertajf-community-session-v1';
let pendingSession: Promise<string> | null = null;
export class ReportError extends Error {}
async function request(path: string, body: unknown, token?: string) {
  let r: Response;
  try { r = await fetch(`${projectUrl}${path}`, { method: 'POST', headers: { apikey: publishableKey, 'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }); }
  catch { throw new ReportError('Não foi possível confirmar a resposta. Atualize a lista antes de tentar de novo.'); }
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = typeof data?.message === 'string' ? data.message : '';
    if (r.status === 429) throw new ReportError('Muitas tentativas. Aguarde alguns minutos.');
    if (msg.startsWith('Limite') || msg.startsWith('Você já') || msg.startsWith('Não é possível') || msg.startsWith('Relato indisponível') || msg.startsWith('Observação deve')) throw new ReportError(msg);
    throw new ReportError('O serviço não confirmou a operação. Atualize a lista e tente mais tarde.');
  }
  return data;
}
async function obtainSession(): Promise<string> {
  let saved: Session | null = null;
  try { saved = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { /* disabled storage or invalid data */ }
  if (saved?.access_token && saved.expires_at > Date.now()/1000 + 60) return saved.access_token;
  let data: any = null;
  if (saved?.refresh_token) {
    // refresh_token vencido/inválido não pode deixar o usuário sem relatar/apoiar: apaga a sessão e cria outra
    try { data = await request('/auth/v1/token?grant_type=refresh_token', {refresh_token: saved.refresh_token}); }
    catch { try { localStorage.removeItem(storageKey); } catch { /* storage indisponível */ } data = null; }
  }
  if (!data?.access_token) data = await request('/auth/v1/signup', {data: {app: 'alertajf'}});
  if (!data?.access_token || !data?.refresh_token) throw new ReportError('Não foi possível iniciar a sessão anônima. Tente mais tarde.');
  const session: Session = {access_token: data.access_token, refresh_token: data.refresh_token, expires_at: data.expires_at || Date.now()/1000 + data.expires_in};
  try { localStorage.setItem(storageKey, JSON.stringify(session)); }
  catch { throw new ReportError('Permita o armazenamento local deste site para manter seu limite de envios e apoios.'); }
  return session.access_token;
}
function session() {
  if (!pendingSession) pendingSession = obtainSession().finally(() => {pendingSession = null;});
  return pendingSession;
}
export async function loadCommunityReports(): Promise<CommunityReport[]> {
  const data = await request('/rest/v1/rpc/ajf_reports', {});
  if (!Array.isArray(data)) throw new ReportError('Resposta de relatos inválida.');
  return data;
}
export async function submitCommunityReport(payload: Record<string, unknown>) {
  return request('/rest/v1/rpc/ajf_submit', {payload}, await session());
}
export async function reactToCommunityReport(reportId: string, reaction: 'seen'|'flag') {
  return request('/rest/v1/rpc/ajf_react', {report_id: reportId, reaction}, await session());
}

// Conta a visualização da mídia do pino (1 por sessão por relato, no play do vídeo
// ou ao abrir pino com foto). Devolve o total de visualizações, ou null se falhar:
// o contador nunca pode atrapalhar quem só quer ver a mídia.
export async function countCommunityMediaView(reportId: string): Promise<number | null> {
  try {
    const data = await request('/rest/v1/rpc/ajf_view', {report_id: reportId}, await session());
    return typeof data === 'number' ? data : null;
  } catch { return null; }
}

export async function withdrawCommunityReport(reportId: string) {
 return request("/rest/v1/rpc/ajf_withdraw", {report_id: reportId}, await session());
}

// Optional photo/video attached to a report, stored in the public relatos-midia bucket.
const mediaExt: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heic', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
export const mediaMaxBytes = 8 * 1024 * 1024;
export const videoMaxBytes = 7 * 1024 * 1024;
const videoTargetBytes = 3 * 1024 * 1024;
const preparedVideos = new WeakMap<File, Promise<File>>();

function prepareReportVideo(file: File, onPreparing?: () => void): Promise<File> {
  const previous = preparedVideos.get(file);
  if (previous) return previous;
  onPreparing?.();
  const limit = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const fallback = new Promise<File>(resolve => {
    timer = setTimeout(() => { limit.abort(); resolve(file); }, 15_000);
  });
  const attempt = import('./report-video')
    .then(({compactReportVideo}) => compactReportVideo(file, videoTargetBytes, limit.signal))
    .catch(() => file);
  const prepared = Promise.race([attempt, fallback]).finally(() => clearTimeout(timer));
  preparedVideos.set(file, prepared);
  return prepared;
}
export function reportMediaUrl(path: string) {
  return `${projectUrl}/storage/v1/object/public/relatos-midia/${path}`;
}
export async function uploadReportMedia(file: File, requestId: string, onPreparing?: () => void, onUploading?: () => void): Promise<ReportMedia> {
  if (!mediaExt[file.type]) throw new ReportError('Formato não aceito. Envie foto (JPG, PNG, WebP ou HEIC) ou vídeo (MP4, MOV ou WebM).');
  const isVideo = file.type.startsWith('video/');
  if (isVideo && file.size > videoMaxBytes) throw new ReportError('O vídeo passa de 7 MB. Envie um vídeo mais curto ou uma foto.');
  if (!isVideo && file.size > mediaMaxBytes) throw new ReportError('A foto passa de 8 MB. Envie uma imagem menor.');
  const upload = isVideo && file.size > videoTargetBytes && typeof VideoEncoder !== "undefined"
    ? await prepareReportVideo(file, onPreparing)
    : file;
  onUploading?.();
  const token = await session();
  const path = `r/${requestId}-1.${mediaExt[upload.type]}`;
  let r: Response;
  try { r = await fetch(`${projectUrl}/storage/v1/object/relatos-midia/${path}`, { method: 'POST', headers: { apikey: publishableKey, Authorization: `Bearer ${token}`, 'Content-Type': upload.type, 'x-upsert': 'true' }, body: upload, signal: AbortSignal.timeout(60000) }); }
  catch { throw new ReportError('Não foi possível confirmar o envio da foto ou vídeo. Verifique sua conexão e tente de novo.'); }
  if (!r.ok) throw new ReportError('O envio da foto ou vídeo falhou. Tente de novo ou publique o relato sem anexo.');
  return { path, kind: isVideo ? 'video' : 'image' };
}
