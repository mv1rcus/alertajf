import datetime as dt
import json
import os
import unittest
from contextlib import redirect_stdout
from io import StringIO
from unittest.mock import patch

import common as c
import portao

AGORA = dt.datetime(2026, 12, 11, 16, 37, tzinfo=dt.timezone.utc)
HORAS = [(AGORA.replace(minute=30) + dt.timedelta(minutes=i * 15)).strftime("%Y-%m-%dT%H:%M")
         for i in range(-4, 4)]


class PrevisaoTest(unittest.TestCase):
    def prever(self, futuro, *, passado=None, cemaden=0.0, horas=HORAS):
        with (patch.dict(os.environ, {"FORCAR_VARREDURA": "0"}),
              patch.object(c, "agora", return_value=AGORA),
              patch.object(c, "_cemaden_acc1h_jf", return_value=cemaden),
              patch.object(c, "http", return_value={"minutely_15": {
                  "time": horas, "precipitation": (passado or [0] * 4) + futuro}}),
              redirect_stdout(StringIO())):
            return c.sinal_portao(consultar_previsao=True)

    def test_previsao_ativa_varredura(self):
        self.assertEqual(self.prever([0.2, 0, 0, 0]), (True, 0.2))

    def test_chuva_recente_nao_e_previsao(self):
        self.assertEqual(self.prever([0, 0, 0, 0], cemaden=0.4), (True, 0))
        self.assertEqual(self.prever([0, 0, 0, 0], passado=[0.3, 0, 0, 0]), (True, 0))

    def test_previsao_e_medicao_podem_coexistir(self):
        self.assertEqual(self.prever([0.2, 0, 0, 0], cemaden=0.4), (True, 0.2))

    def test_tempo_seco(self):
        self.assertEqual(self.prever([0.1, 0, 0, 0]), (False, 0.1))

    def test_dado_incompleto_ou_fora_da_janela(self):
        self.assertEqual(self.prever([0.2, None, 0, 0]), (True, None))
        self.assertEqual(self.prever([0.2, 0, 0, 0], horas=HORAS[1:]), (True, None))
        self.assertEqual(self.prever([0, 0, 0, 0], horas=None), (False, None))

    def test_falha_na_fonte(self):
        with (patch.dict(os.environ, {"FORCAR_VARREDURA": "0"}),
              patch.object(c, "_cemaden_acc1h_jf", return_value=0),
              patch.object(c, "http", side_effect=TimeoutError),
              redirect_stdout(StringIO())):
            self.assertEqual(c.sinal_portao(consultar_previsao=True), (True, None))

    def test_varredura_forcada_nao_dispara_alerta(self):
        with patch.dict(os.environ, {"FORCAR_VARREDURA": "1"}):
            self.assertEqual(c.sinal_portao(consultar_previsao=True), (True, None))

    def test_anotacao_sem_perder_output(self):
        saida = StringIO()
        with (patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "GITHUB_OUTPUT": ""}),
              patch.object(c, "agora", return_value=AGORA),
              patch.object(c, "sinal_portao", return_value=(True, 0.2)),
              redirect_stdout(saida)):
            portao.main()
        linhas = saida.getvalue().splitlines()
        self.assertEqual(linhas[0], "chove=true")
        comando, mensagem = linhas[1][2:].split("::", 1)
        self.assertTrue(comando.endswith("title=ChuvaJF-previsao-v1"))
        self.assertEqual(json.loads(mensagem), {"verificado_em": AGORA.isoformat(),
                                               "estado": "chuva_prevista", "mm_proxima_hora": 0.2})


if __name__ == "__main__":
    unittest.main()
