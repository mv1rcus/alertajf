import { describe, expect, it } from "vitest";
import { estadoNoel, noelNoMapa, ROTA } from "@/lib/papaiNoel";
import { BAIRROS } from "@/lib/bairros";

describe("papaiNoel", () => {
  it("fica no Polo Norte até 24/12", () => {
    const e = estadoNoel(Date.parse("2026-12-10T12:00:00-03:00"));
    expect(e.fase).toBe("polo");
    expect(e.texto).toContain("faltam 15 dias");
    expect(estadoNoel(Date.parse("2026-12-24T12:00:00-03:00")).texto).toContain("falta 1 dia");
  });
  it("no dia 25 está em JF e entrega todos os bairros ao longo do dia", () => {
    expect(ROTA).toHaveLength(BAIRROS.length);
    const ini = estadoNoel(Date.parse("2026-12-25T00:00:00-03:00"));
    const fim = estadoNoel(Date.parse("2026-12-25T23:59:00-03:00"));
    expect(ini.fase).toBe("jf");
    expect(fim.fase === "jf" && fim.entregues.length).toBe(BAIRROS.length - 1);
  });
  it("sai do mapa à 00h do dia 26", () => {
    expect(noelNoMapa(Date.parse("2026-12-26T00:00:01-03:00"))).toBe(false);
  });
});
