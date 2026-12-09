/**
 * Golem desperto (Ameaças de Arton p. 134-135): os materiais de chassi do compêndio dos Suplementos de Arton.
 * - Ferro vinha como habilidade ("ability") sem subtipo, fora dos poderes de raça do golem.
 * - Ferro, Gelo Eterno e Pedra mudavam "system.attributes.movement.walk", que é o objeto inteiro do deslocamento: os
 *   6 m nunca valiam. O número fica em walk.base, como no Chassi do Jogo do Ano.
 * - "Seu deslocamento não é reduzido por uso de armadura ou excesso de carga" (Carne, Ferro, Gelo Eterno, Pedra) e "por
 *   armaduras pesadas ou excesso de carga" (Bronze) não tinham efeito. Viram as marcas ignora-armadura e ignora-carga
 *   que o sistema lê no cálculo do deslocamento, como no Chassi do Jogo do Ano. A Sucata já tinha pela tabela dos
 *   suplementos.
 */
import { MODULE_ID } from "../constants.mjs";

const mudanca = (key, type, value) => ({ key, type, value, phase: "initial", priority: null });

function semReducao(itemId, nome) {
	return {
		_id: `${itemId.slice(0, 12)}Gl01`,
		name: `${nome}: deslocamento não reduzido por armadura ou carga`,
		img: null,
		type: "base",
		transfer: true,
		disabled: false,
		duration: { value: null, units: "seconds", expiry: null },
		system: { changes: [mudanca("system.attributes.movement.tags", "add", "ignora-armadura"), mudanca("system.attributes.movement.tags", "add", "ignora-carga")], onuse: false },
		flags: { [MODULE_ID]: { golemDesperto: true } }
	};
}

/** Por id no compêndio ameacas-de-arton: campos do item, efeitos com o deslocamento no objeto e efeitos novos. */
const ITENS = {
	I2kQw0yWATUDkveo: { nome: "Ferro", sistema: { tipo: "racial", subtipo: "Golem" }, deslocamento: ["VkYkpVmjUgFmfbCG"], novos: [semReducao("I2kQw0yWATUDkveo", "Ferro")] },
	aCudlZenYYvAKRlQ: { nome: "Gelo", deslocamento: ["huu6h168QcjV5hy1"], novos: [semReducao("aCudlZenYYvAKRlQ", "Gelo Eterno")] },
	u4D1KBXjWEybe7j6: { nome: "Pedra", deslocamento: ["LyvDd1ui6keGfrFO"], novos: [semReducao("u4D1KBXjWEybe7j6", "Pedra")] },
	O9O5PZTW7KcyWYnH: { nome: "Carne", novos: [semReducao("O9O5PZTW7KcyWYnH", "Carne")] },
	lPhrrs40gViNiQOT: { nome: "Bronze", novos: [semReducao("lPhrrs40gViNiQOT", "Bronze")] }
};

const DESLOCAMENTO_INTEIRO = "system.attributes.movement.walk";

function contar(stats, regra) {
	if (stats) stats[regra] = (stats[regra] ?? 0) + 1;
}

function idDoItem(item) {
	if (ITENS[item._id]?.nome === item.name) return item._id;
	const origem = item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";
	const id = origem.match(/^Compendium\.suplementos-de-arton\.ameacas-de-arton\.(?:Item\.)?(\w{16})$/)?.[1];
	return id && ITENS[id]?.nome === item.name ? id : null;
}

/** @returns {boolean} se mudou algo */
export function corrigirGolemDesperto(item, stats) {
	if (item?.type !== "poder") return false;
	const id = idDoItem(item);
	if (!id) return false;
	const entrada = ITENS[id];
	let mudou = false;
	for (const [campo, valor] of Object.entries(entrada.sistema ?? {})) {
		item.system ??= {};
		if (item.system[campo] === valor) continue;
		item.system[campo] = valor;
		mudou = true;
	}
	item.effects ??= [];
	for (const ef of item.effects) {
		if (!entrada.deslocamento?.includes(ef._id)) continue;
		for (const ch of ef.system?.changes ?? ef.changes ?? []) {
			if (ch.key !== DESLOCAMENTO_INTEIRO) continue;
			ch.key = `${DESLOCAMENTO_INTEIRO}.base`;
			mudou = true;
		}
	}
	for (const novo of entrada.novos ?? []) {
		if (item.effects.some((e) => e._id === novo._id)) continue;
		item.effects.push({ ...structuredClone(novo), img: item.img ?? "icons/svg/aura.svg" });
		mudou = true;
	}
	if (mudou) contar(stats, "golem-desperto");
	return mudou;
}
