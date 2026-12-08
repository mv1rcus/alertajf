import { temaNatalAtivo } from "@/lib/tema";

export { temaNatalAtivo };

const CORES = ["#ff3b3b", "#2fe08a", "#ffd23f", "#4da3ff"];
const NEVE = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 2 + (i % 4),
  dur: 9 + (i % 7) * 2,
  delay: -((i * 1.7) % 14),
  op: 0.35 + (i % 5) * 0.11,
}));

/** Gorro de Papai Noel: vai DENTRO do .brand-icon, assentado na borda de cima do ícone. */
export function GorroNatal() {
  return (
    <svg className="natal-gorro" viewBox="0 0 44 30" aria-hidden="true">
      <path d="M6 22 C8 8 20 2 31 7 C28 11 33 17 38 22 Z" fill="#d62d2d" />
      <path d="M6 22 C9 12 15 7 22 5" fill="none" stroke="#f26a6a" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
      <rect x="3" y="20" width="38" height="8" rx="4" fill="#fff" />
      <circle cx="33" cy="6" r="4.6" fill="#fff" />
    </svg>
  );
}

/** Pisca-pisca contido no cabeçalho; a neve continua cobrindo a página. */
export function NatalLuzes() {
  return (
    <div className="natal-header-deco" aria-hidden="true">
      <svg className="natal-fio" viewBox="0 0 1000 40" preserveAspectRatio="none">
        <path d="M0 4 Q 62 30 125 4 T 250 4 T 375 4 T 500 4 T 625 4 T 750 4 T 875 4 T 1000 4" fill="none" stroke="#2a3b30" strokeWidth="2" />
      </svg>
      <div className="natal-luzes">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ ["--c" as string]: CORES[i % 4], animationDelay: `${(i % 4) * 0.45}s`, marginTop: i % 2 ? 6 : 14 }} />
        ))}
      </div>
    </div>
  );
}

/** Neve decorativa na página, sem interceptar cliques. */
export function NatalTema() {
  return (
    <div className="natal-deco" aria-hidden="true">
      {NEVE.map((f, i) => (
        <b key={i} className="natal-floco" style={{ left: `${f.left}%`, width: f.size, height: f.size, opacity: f.op, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }} />
      ))}
    </div>
  );
}

export const natalCss = `
.ajf.natal{background:radial-gradient(ellipse at top,#12301f 0%,#0b1420 55%) fixed}
.ajf.natal .top{background:#0f2219;border-color:#2a4a36;height:88px;position:relative;isolation:isolate;overflow:hidden}
.ajf.natal h1 span{color:#ff6a6a}
.ajf.natal .card{border-color:#2f6b4a;box-shadow:0 0 22px #2fbf7114,inset 0 0 0 1px #ff5d5d14}
.ajf.natal .brand-icon{position:relative;overflow:visible}
.ajf.natal .natal-gorro{position:absolute;width:40px;height:27px;left:-5px;top:-18px;transform:rotate(-10deg);transform-origin:50% 100%;pointer-events:none;filter:drop-shadow(0 1px 1px #0006)}
.noel-botao{position:absolute;z-index:500;right:12px;bottom:34px;width:52px;height:52px;border-radius:50%;border:0;background:#fff;box-shadow:0 2px 8px #0008;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.noel-faixa{position:absolute;z-index:500;left:10px;right:76px;bottom:34px;background:#0f2219ee;border:1px solid #2f6b4a;color:#fff;border-radius:8px;padding:5px 8px;font-size:10px;line-height:1.25}
.noel-pino{filter:drop-shadow(0 2px 5px #000a)}
.noel-icone{transition:transform 2.5s ease-in-out}
.noel-parado{animation:noel-balanca 3.2s ease-in-out infinite}
@keyframes noel-balanca{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-4px) rotate(4deg)}}
@media(prefers-reduced-motion:reduce){.noel-parado{animation:none}.noel-icone{transition:none}}
.noel-entrega{width:12px;height:12px;background:#ff5d5d;border:2px solid #fff;border-radius:3px}
.natal-header-deco{position:absolute;inset:0;pointer-events:none;z-index:-1;overflow:hidden}
.natal-header-deco .natal-fio{position:absolute;left:0;top:0;width:100%;height:34px}
.natal-header-deco .natal-luzes{position:absolute;left:64px;right:0;top:0;height:40px;display:flex;justify-content:space-around}
.natal-header-deco .natal-luzes i{display:block;width:10px;height:15px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;background:var(--c);box-shadow:0 0 12px 4px color-mix(in srgb,var(--c) 55%,transparent);animation:natal-pisca 1.8s ease-in-out infinite}
.natal-deco{position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden}
.natal-floco{position:absolute;top:-10px;border-radius:50%;background:#fff;animation:natal-cai linear infinite}
@keyframes natal-pisca{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes natal-cai{to{transform:translate(18px,110vh)}}
@media(prefers-reduced-motion:reduce){.natal-floco,.natal-header-deco .natal-luzes i{animation:none}.natal-floco{display:none}}
`;
