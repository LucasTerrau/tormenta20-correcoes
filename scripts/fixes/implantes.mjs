import { warn, wrap } from "../util.mjs";

/**
 * Implantes (HdA p. 222): "para cada implante, você sofre uma penalidade de –2 em Adestramento, Diplomacia e Fortitude".
 * Os implantes do compêndio não aplicam nada; só a Marca da Cobaia dos Médicos Monstros (–1 por implante, que é a
 * penalidade reduzida dela) e o Corpo Resiliente (anula a parte da Fortitude) mexiam nisso. Quem tinha implante sem a
 * Marca ficava sem penalidade. Agora, sem a Marca, cada implante dá –2 nas três perícias, e com Corpo Resiliente
 * ("você não sofre a penalidade em Fortitude por implantes") a Fortitude fica sem penalidade, com ou sem a Marca. O efeito
 * do Corpo Resiliente veio desligado pela migração (não havia penalidade para anular); a conta aqui não depende dele.
 */
const ehImplante = (i) => i.type === "poder" && /^implante\s*:/i.test(i.name ?? "");
const poder = (actor, re) => actor.items.find((i) => i.type === "poder" && re.test(i.name ?? ""));
const ativo = (item) => !!item?.effects?.some((e) => e.transfer !== false && !e.disabled && (e.system?.changes ?? []).some((c) => /pericias\.fort\.bonus/.test(c.key)));

export default {
	id: "penalidadeImplantes",
	name: "Penalidade dos implantes",
	hint: "Cada implante (Implante: …) dá –2 em Adestramento, Diplomacia e Fortitude (HdA). Com a Marca da Cobaia dos Médicos Monstros vale o –1 dela; com Corpo Resiliente a Fortitude fica sem penalidade.",
	init() {
		wrap("CONFIG.Actor.documentClass.prototype.applyActiveEffects", function (wrapped, phase, ...args) {
			const resultado = wrapped(phase, ...args);
			if (phase !== "initial" || this.type !== "character") return resultado;
			try {
				const n = this.items.filter(ehImplante).length;
				if (!n) return resultado;
				const marca = poder(this, /^procedimento inicial/i);
				const resiliente = poder(this, /^corpo resiliente/i);
				for (const k of ["ades", "dipl", "fort"]) {
					const bonus = this.system?.pericias?.[k]?.bonus;
					if (!Array.isArray(bonus)) continue;
					// O que os efeitos já aplicam: a Marca dá –1 por implante; o Corpo Resiliente (se ligado), +1 na Fortitude.
					const jaTem = (marca && ativo(marca) ? -n : 0) + (k === "fort" && resiliente && ativo(resiliente) ? n : 0);
					const devido = k === "fort" && resiliente ? 0 : marca ? -n : -2 * n;
					if (devido - jaTem) bonus.push(String(devido - jaTem));
				}
			} catch (error) {
				warn("Falha na penalidade dos implantes.", error);
			}
			return resultado;
		});
		// Corpo Resiliente escreve "@Implante" (com maiúscula): o mesmo número.
		wrap("CONFIG.Actor.documentClass.prototype.getRollData", function (wrapped, ...args) {
			const data = wrapped(...args);
			if (data && typeof data === "object" && data.Implante === undefined) data.Implante = this.items?.filter?.(ehImplante).length ?? 0;
			return data;
		});
	}
};
