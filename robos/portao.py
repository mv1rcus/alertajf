"""Portão da varredura e sinal de previsão (independente da decisão de varrer)."""
import json
import os

import common as c


def main():
    aberta, mm_previstos = c.sinal_portao(consultar_previsao=True)
    resultado = "chove=" + str(aberta).lower()
    print(resultado)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as saida:
            saida.write(resultado + "\n")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        sinal = {
            "verificado_em": c.agora().isoformat(timespec="seconds"),
            "estado": ("indisponivel" if mm_previstos is None else
                       "chuva_prevista" if mm_previstos >= c.LIMIAR_PREVISAO_MM else "abaixo_do_limiar"),
            "mm_proxima_hora": None if mm_previstos is None else round(mm_previstos, 3),
        }
        print("::notice file=robos/portao.py,line=1,title=ChuvaJF-previsao-v1::" + json.dumps(sinal))


if __name__ == "__main__":
    main()
