import { warn, wrap } from "../util.mjs";

/**
 * Armas naturais de raça e de poderes (Mordida, Chifres, Cascos, Garras: "arma natural, dano 1d6, crítico x2", JdA
 * cap. 1) atacam pelo item do poder. O sistema só multiplica o dano no crítico quando o item é do tipo arma, e a
 * margem do poder fica sem valor: o 20 natural de uma mordida rolava 1d6 em vez de 2d6.
 * Correção: poder com teste de ataque cujo d20 cai na margem (a do item, ou 20) rola o dano como crítico, com o
 * multiplicador do item ou ×2. Achado no torneio de duplas (08/12/2026).
 */
export default {
	id: "criticoArmaNatural",
	name: "Crítico das armas naturais",
	hint: "Mordida, Chifres, Cascos e outras armas naturais que atacam pelo item do poder: no 20 natural (ou na margem do item) o dano multiplica, como numa arma (JdA p. 237). O sistema só multiplicava em itens do tipo arma.",
	init() {
		wrap("CONFIG.Item.documentClass.prototype.rollDamage", function (wrapped, config = {}, ...args) {
			try {
				if (this.type === "poder" && !config?.critical) {
					const ataque = Object.values(this.system?.rolled ?? {}).find((r) => r?.options?.type === "attack");
					const d20 = ataque?.dice?.[0];
					const margem = Number(this.system?.criticoM) || Number(d20?.options?.critical) || 20;
					if (d20?.faces === 20 && d20.total >= margem) config = { ...config, critical: true };
				}
			} catch (error) {
				warn("Falha ao conferir o crítico da arma natural.", error);
			}
			return wrapped(config, ...args);
		});
	}
};
