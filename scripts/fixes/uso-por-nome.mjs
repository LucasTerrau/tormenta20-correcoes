import { wrap } from "../util.mjs";

/**
 * Bug: efeito de uso com "Itens específicos" preenchido (Fúria da Savana → Fúria, Inspiração Marcial → Inspiração, Raio
 * Poderoso → Raio Arcano, as melhorias da Marca da Presa, Luz Sagrada → Luz…) também marca o tipo do item (poder, magia,
 * ataque). Nos testes de perícia e de atributo o sistema exige os dois; no uso de poderes, magias, armas e consumíveis
 * bastava o tipo, e o efeito entrava em todo item daquele tipo: a Fúria da Savana somava +1 em ataque à distância na
 * Inspiração, a Inspiração Marcial aparecia na Fúria e o Raio Poderoso em qualquer poder. São 30 efeitos assim nos
 * compêndios do sistema.
 * Correção: efeito com itens específicos só vale nos itens com esses nomes (sem diferença de maiúsculas e acentos). O
 * efeito do próprio item que está sendo usado continua valendo.
 */
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function valeParaOItem(ef, item) {
	const nomes = ef?.system?.abilityUse?.names;
	if (!nomes?.size || ef.parent === item || ef.parent?.id === item?.id) return true;
	const alvo = slug(item?.name);
	for (const n of nomes) if (slug(n) === alvo) return true;
	return false;
}

export default {
	id: "usoPorNome",
	name: "Efeitos de uso só nos itens escolhidos",
	hint: "Poder que melhora um item específico (Fúria da Savana, Inspiração Marcial, Raio Poderoso, Luz Sagrada…) deixa de aparecer no uso de qualquer outro poder, magia ou arma.",
	init() {
		wrap("CONFIG.Item.documentClass.prototype._allApplicableOnUseEffects", function (wrapped, ...args) {
			const lista = wrapped(...args);
			try {
				return Array.isArray(lista) ? lista.filter((ef) => valeParaOItem(ef, this)) : lista;
			} catch (e) {
				return lista;
			}
		});
	}
};
