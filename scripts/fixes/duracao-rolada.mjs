import { MODULE_ID } from "../constants.mjs";
import { wrap } from "../util.mjs";

/**
 * Falta de automação: habilidade de criatura com condição de duração aleatória ("enjoadas durante 1d6 rodadas", Mau
 * Cheiro dos trogs; "surdas por 1d4 rodadas", Besta Trovão) não tinha como levar a duração para o efeito.
 * Correção: o efeito do item marcado com `duracaoRolada` (migracao/npcs-habilidades.mjs) rola a fórmula quando o
 * cartão sai, na entrada do cartão com a mesma condição. O botão mostra quantas rodadas saíram, e a condição aplicada
 * dura isso.
 */
export default {
	id: "duracaoRolada",
	name: "Habilidades de criatura: duração em rodadas rolada no cartão",
	hint: "Condições de \"1d4 rodadas\" nas habilidades de criatura rolam a duração quando o cartão sai, e o efeito aplicado dura o que saiu.",
	init() {
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			// O sistema troca o efeito com nome de condição pela condição oficial e a marca se perde: acha a entrada do
			// cartão pelo status do efeito do item.
			const usadas = new Set();
			for (const fonte of this.effects ?? []) {
				const formula = fonte.getFlag?.(MODULE_ID, "duracaoRolada");
				if (!formula) continue;
				const status = fonte.name.slugify().replace("-", "");
				const lista = (config.options?.effects ?? []).find((l) => {
					const x = Array.isArray(l) ? l[0] : l;
					return x && !usadas.has(x) && (x.name === fonte.name || [...(x.statuses ?? [])].includes(status));
				});
				const efeito = Array.isArray(lista) ? lista[0] : lista;
				if (!efeito) continue;
				usadas.add(efeito);
				let roll;
				try {
					roll = await new Roll(formula).evaluate();
				} catch (erro) {
					console.warn(`${MODULE_ID} | duração "${formula}" não rolou`, erro);
					continue;
				}
				const rodadas = Math.max(1, roll.total);
				efeito.duration = { ...(efeito.duration ?? {}), value: rodadas, units: "rounds", expiry: "turnStart" };
				efeito.name = `${efeito.name} (${rodadas} ${rodadas === 1 ? "rodada" : "rodadas"})`;
			}
			return wrapped(config, ...args);
		});
	}
};
