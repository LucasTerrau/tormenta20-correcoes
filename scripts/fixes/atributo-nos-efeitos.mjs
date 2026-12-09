import { warn, wrap } from "../util.mjs";

/**
 * Bug (Foundry v14): o núcleo passou a resolver o "@" dos efeitos (@int, @sab, @car…) no começo da fase de aplicação,
 * com o atributo de antes dos aumentos (Aumento de Atributo, Desejo) e dos itens (Tiara da Sapiência). Antes, o valor ia
 * como texto e o sistema o resolvia depois, com o atributo final. O Inventário Organizado de um inventor com Int 6, três
 * aumentos e a Tiara somava 6 na carga em vez de 11. O mesmo vale para Explorador, Égide Sagrada, Couraceiro, Blindagem,
 * Casca Grossa, Sarado, Aura Sagrada, Percepção Temporal e outros.
 * Correção: na fase inicial, @for…@car valem o atributo como está na hora (valor + bônus), e as mudanças que usam
 * atributo vêm depois das outras de mesma prioridade, quando os aumentos e os itens já entraram.
 */
const ATRIBUTO = /@(for|des|con|int|sab|car)\b/;

/** Atributos do ator na fase inicial de efeitos (null fora dela). */
let PREPARO = null;

const usaAtributo = (change) => typeof change?.value === "string" && ATRIBUTO.test(change.value) && !String(change.key ?? "").startsWith("system.atributos.");

export default {
	id: "atributoNosEfeitos",
	name: "Efeitos com atributo usam o valor final",
	hint: "Efeitos que somam um atributo (@int, @sab, @car…), como Inventário Organizado, Explorador, Égide Sagrada, Couraceiro e Casca Grossa, usam o atributo com os aumentos e os itens. No Foundry v14 eles pegavam o valor de antes.",
	init() {
		// Prioridade padrão: as mudanças com atributo ficam depois das outras do mesmo tipo.
		wrap("CONFIG.ActiveEffect.documentClass.prototype.prepareBaseData", function (wrapped, ...args) {
			const resultado = wrapped(...args);
			try {
				const fonte = this._source?.system?.changes ?? [];
				this.system?.changes?.forEach((change, i) => {
					if (usaAtributo(change) && fonte[i]?.priority == null && Number.isFinite(change.priority)) change.priority += 0.5;
				});
			} catch (error) {
				warn("Falha ao ordenar efeito com atributo.", error);
			}
			return resultado;
		});
		wrap("CONFIG.Actor.documentClass.prototype.applyActiveEffects", function (wrapped, phase) {
			const anterior = PREPARO;
			PREPARO = phase === "initial" && this.system?.atributos ? this.system.atributos : null;
			try {
				return wrapped(phase);
			} finally {
				PREPARO = anterior;
			}
		});
		wrap("CONFIG.ActiveEffect.documentClass.prototype.getReplacementData", function (wrapped, base) {
			const dados = wrapped(base);
			const atributos = PREPARO;
			if (!atributos || !dados || typeof dados !== "object") return dados;
			const vivo = { ...dados };
			for (const chave of Object.keys(atributos)) {
				Object.defineProperty(vivo, chave, {
					enumerable: true,
					configurable: true,
					get: () => (Number(atributos[chave]?.value) || 0) + (Number(atributos[chave]?.bonus) || 0)
				});
			}
			return vivo;
		});
	}
};
