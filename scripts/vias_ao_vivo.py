#!/usr/bin/env python3
"""Espelha as vias interditadas ao vivo de Juiz de Fora (PJF em Alerta, fonte Waze).

O site tenta ler a API da PJF direto do navegador; este arquivo é o plano B
para quando o site deles falha (certificado TLS vencido em 10/12/2026) ou o CORS muda.
Saída: public/vias-ao-vivo.json, publicado na branch "dados" pelo workflow
"Vias interditadas ao vivo (JF)". Só reescreve se a lista de vias mudar.
"""
import json, os, subprocess
from datetime import datetime, timezone

FONTE = "https://alerta.pjf.mg.gov.br/api/waze-feed.php?tipo=interditadas"
SAIDA = os.path.join(os.path.dirname(__file__), "..", "public", "vias-ao-vivo.json")


def baixar():
    # Tenta com verificação TLS normal; se falhar (certificado vencido), repete com -k.
    # Endpoint público somente-leitura, mesmo dado que a página /vias mostra.
    for extra in ([], ["-k"]):
        r = subprocess.run(["curl", "-sS", "--max-time", "25", *extra, FONTE], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            return r.stdout
    raise SystemExit("Falha ao baixar o feed de vias da PJF")


def principal():
    d = json.loads(baixar())
    vias, vistos = [], set()
    for a in d.get("alerts", []):
        if a.get("type") != "ROAD_CLOSED":
            continue
        if a.get("city") and a.get("city") != "Juiz de Fora":
            continue
        loc = a.get("location") or {}
        lat, lon = loc.get("y"), loc.get("x")
        if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)):
            continue
        rua = (a.get("street") or "").strip() or "Via não identificada"
        vid = a.get("uuid") or f"{rua}-{lat},{lon}"
        if vid in vistos:
            continue
        vistos.add(vid)
        pub = a.get("pubMillis")
        vias.append({"id": vid, "rua": rua, "lat": lat, "lon": lon, "desde": pub if isinstance(pub, int) else None})
    if os.path.exists(SAIDA):
        try:
            if json.load(open(SAIDA, encoding="utf-8")).get("vias") == vias:
                return  # mesma lista, não reescreve (evita commit vazio)
        except Exception:
            pass
    saida = {"vias": vias, "fonte": "PJF em Alerta / Waze", "fonte_atualizada_em": datetime.now(timezone.utc).isoformat()}
    with open(SAIDA, "w", encoding="utf-8") as f:
        f.write(json.dumps(saida, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    principal()
