import { naFila, warn } from "../util.mjs";
import { executaAqui } from "./poderes-automaticos.mjs";

/**
 * Classes do Guia de NPCs & DBs.
 * - Grito de Kiai (samurai): "a cada quatro níveis, o bônus de dano aumenta conforme a tabela da classe", mas o dano
 *   ficava em +1d4 e o efeito "Aumenta o dano" deixava subir de graça quanto quisesse. Agora o dado segue o nível de
 *   samurai (1d6 no 5º, 1d8 no 9º, 1d10 no 13º, 1d12 no 17º) e a opção avulsa sai.
 * - O compêndio grava o subtipo "MIragem" em poderes da miragem; na ficha vira "Miragem".
 */
const DADOS = ["1d4", "1d6", "1d8", "1d10", "1d12"];
const NIVEIS_KIAI = [5, 9, 13, 17];
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const nivelNaClasse = (actor, nome) => Number(actor.items.find((i) => i.type === "classe" && slug(i.name) === nome)?.system?.niveis) || 0;

async function ajustarKiai(actor) {
	const kiai = actor.itemTypes?.poder?.find((p) => slug(p.name) === "grito de kiai");
	if (!kiai) return;
	const nivel = nivelNaClasse(actor, "samurai") || Number(actor.system?.attributes?.nivel?.value) || 1;
	const dado = DADOS[NIVEIS_KIAI.filter((n) => nivel >= n).length];
	const dano = kiai.effects.find((e) => (e.system?.changes ?? []).some((c) => c.key === "dano") && !(e.system.changes ?? []).some((c) => c.key === "efeito.dano"));
	if (dano) {
		const changes = dano.system.changes.map((c) => (c.key === "dano" ? { ...c, value: dado } : c));
		if (changes.some((c, i) => String(c.value) !== String(dano.system.changes[i].value))) await dano.update({ "system.changes": changes, name: `Grito de Kiai (+${dado} de dano)` });
	}
	const avulsa = kiai.effects.filter((e) => (e.system?.changes ?? []).some((c) => c.key === "efeito.dano"));
	if (avulsa.length) await kiai.deleteEmbeddedDocuments("ActiveEffect", avulsa.map((e) => e.id));
}

async function corrigirSubtipo(item) {
	if (item.system?.subtipo === "MIragem") await item.update({ "system.subtipo": "Miragem" });
}

async function revisar(actor) {
	if (actor?.type !== "character" || !executaAqui(actor)) return;
	for (const item of actor.itemTypes?.poder ?? []) await corrigirSubtipo(item);
	await ajustarKiai(actor);
}

export default {
	id: "classesGuia",
	name: "Classes do Guia de NPCs",
	hint: "Grito de Kiai sobe o dado de dano com o nível de samurai (1d6 no 5º até 1d12 no 17º), sem a opção de subir de graça; Dança da Areia sobe no 5º, 9º, 13º e 17º; o subtipo \"MIragem\" do compêndio vira \"Miragem\".",
	init() {
		// Uma revisão por vez em cada ficha: classe e Grito de Kiai postos juntos tentavam apagar o mesmo efeito duas vezes.
		const tentar = (actor) => naFila(`classesGuia:${actor.uuid}`, () => revisar(actor)).catch((error) => warn("Falha ao ajustar as classes do Guia de NPCs.", error));
		Hooks.once("ready", async () => {
			for (const actor of game.actors.filter((a) => a.type === "character")) await tentar(actor);
		});
		Hooks.on("createItem", (item) => {
			if (item.parent?.documentName === "Actor" && ["poder", "classe"].includes(item.type)) tentar(item.parent);
		});
		Hooks.on("updateItem", (item, mudanca) => {
			if (item.type === "classe" && item.parent?.documentName === "Actor" && foundry.utils.hasProperty(mudanca, "system.niveis")) tentar(item.parent);
		});
	}
};
