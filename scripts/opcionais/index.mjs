/**
 * Regras opcionais do Heróis de Arton. Cada uma registra seus ganchos sempre (no init/ready) e confere na hora se está
 * ligada (opcional("chave")): ligar ou desligar na janela vale sem recarregar.
 */
import complicacoes from "./complicacoes.mjs";
import idades from "./idades.mjs";
import combate from "./combate.mjs";
import morte, { desafiarAMorte } from "./morte.mjs";

// Mesa, cozinha, masmorra, domínios e batalhas ficam no módulo Tormenta20 — Painéis do Mestre (tormenta20-mestre).
const REGRAS = [complicacoes, idades, combate, morte];

export function iniciarOpcionais() {
	// Uma regra que falhe não derruba as outras.
	for (const r of REGRAS) {
		try {
			r.init?.();
		} catch (error) {
			console.error("tormenta20-correcoes | Falha ao preparar uma regra opcional", error);
		}
	}
}

export function prontoOpcionais() {
	const modulo = game.modules.get("tormenta20-correcoes");
	if (modulo) modulo.api = { ...(modulo.api ?? {}), desafiarAMorte };
	for (const r of REGRAS) r.ready?.();
}
