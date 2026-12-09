/**
 * Habilidades de classe do Jogo do Ano com número ou condição errados (tabela em classes-dados.mjs,
 * gerada por dev/gerar-classes.mjs). As correções casam pelo id do item no compêndio do sistema (ou pela
 * origem da cópia na ficha): as classes variantes dos suplementos têm itens de mesmo nome.
 */
import { MODULE_ID } from "../constants.mjs";
import { CORRECOES, REQUER } from "./classes-dados.mjs";
import { atualizarEfeitoNovo, remendarEfeito, setarCaminho } from "./suplementos.mjs";

function contar(stats, regra) {
	if (stats) stats[regra] = (stats[regra] ?? 0) + 1;
}

/** O item é o do compêndio do sistema (ou uma cópia dele numa ficha). */
function ehOItem(item, id) {
	if (item._id === id) return true;
	const origem = item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";
	// Fichas antigas guardam a origem sem o ".Item.".
	return origem === `Compendium.tormenta20.poderes.Item.${id}` || origem === `Compendium.tormenta20.poderes.${id}`;
}

// Fora da varredura das classes (achado na mesa de um amigo do usuário, 09/12/2026): estes efeitos valiam com qualquer
// arma. En Garde e Touché pedem arma corpo a corpo leve ou ágil (JdA p. 48), Ataque Preciso uma arma numa mão e nada na
// outra (p. 133), e Arsenal das Profundezas vale com azagaias, lanças e tridentes (devoto de Oceano).
const REQUER_EXTRA = [
	{ id: "IqJ3GFdasl7Q9h59", nome: "En Garde", efeito: "ouxTd4Gqy6ItBcIp", arma: "leveOuAgil" },
	{ id: "IqJ3GFdasl7Q9h59", nome: "En Garde", efeito: "6djn8PYwO60K56ZM", arma: "leveOuAgil" },
	{ id: "21SxkshTwQ9L3XPH", nome: "Touché", efeito: "wPLHfySzaYq9mSn1", arma: "leveOuAgil" },
	{ id: "jbrgzDjAbJGdOEux", nome: "Ataque Preciso", efeito: "I7ZcFDrBbMxCsFTh", arma: "umaArma" },
	{ id: "7tTutIetS7XoKEXp", nome: "Arsenal das Profundezas", efeito: "kxNj0ftgP5jLBlFi", soComArma: "lancaTridente" }
];

const POR_ID = new Map(CORRECOES.map((c) => [c.id, c]));
const REQUER_POR_ITEM = [...REQUER, ...REQUER_EXTRA].reduce((m, r) => m.set(r.id, [...(m.get(r.id) ?? []), r]), new Map());

function correcaoDo(item) {
	for (const [id, correcao] of POR_ID) if (ehOItem(item, id)) return correcao;
	return null;
}

/** Correções da tabela de classes que valem para este efeito (para gravar a marca junto). */
export function remendosDasClasses(item, ef) {
	if (item?.type !== "poder") return [];
	const patch = correcaoDo(item)?.efeitos?.[ef?._id];
	return patch ? [{ chave: "cls", patch }] : [];
}

/** @returns {boolean} se mudou algo */
export function corrigirClasses(item, stats) {
	if (item?.type !== "poder") return false;
	let mudou = false;
	const correcao = correcaoDo(item);
	if (correcao) {
		for (const ef of item.effects ?? []) {
			const patch = correcao.efeitos[ef._id];
			if (patch && remendarEfeito(ef, "cls", patch)) {
				contar(stats, "classe-efeito");
				mudou = true;
			}
		}
		for (const [caminho, valor] of Object.entries(correcao.patch)) {
			if (setarCaminho(item, caminho, valor)) {
				contar(stats, "classe-item");
				mudou = true;
			}
		}
		item.effects ??= [];
		for (const novo of correcao.novos) {
			const existente = item.effects.find((e) => e._id === novo._id);
			if (existente) {
				// Já gravado na ficha: segue a versão atual da correção (alterações e marcas do módulo).
				if (atualizarEfeitoNovo(existente, novo)) {
					contar(stats, "classe-efeito-novo");
					mudou = true;
				}
				continue;
			}
			item.effects.push(structuredClone(novo));
			contar(stats, "classe-efeito-novo");
			mudou = true;
		}
	}
	const condicoes = [...REQUER_POR_ITEM].filter(([id]) => ehOItem(item, id)).flatMap(([, lista]) => lista);
	for (const r of condicoes) {
		const ef = item.effects?.find((e) => e._id === r.efeito);
		if (!ef) continue;
		const flags = (ef.flags ??= {})[MODULE_ID] ??= {};
		const chave = r.soComArma ? "soComArma" : r.arma ? "requerArma" : "requerArmadura";
		const valor = r.soComArma ?? r.arma ?? r.armadura;
		if (flags[chave] === valor) continue;
		flags[chave] = valor;
		contar(stats, "classe-requer-equipamento");
		mudou = true;
	}
	return mudou;
}
