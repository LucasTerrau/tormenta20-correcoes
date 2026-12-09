import { MODULE_ID } from "../constants.mjs";
import { warn } from "../util.mjs";
import { executaAqui } from "./poderes-automaticos.mjs";

/**
 * Sede de Batalha (Keenn, Guerra Artoniana p. 12): em combate, 1 PM temporário no início de cada turno do devoto, até o
 * nível dele por cena. O poder não tinha item nem automação. Agora, no início do turno de quem tem o poder, sai no chat
 * (só para os donos) um cartão com o botão de receber o PM; o botão conta os PM ganhos no combate e para no nível. O
 * botão fica com o jogador porque o livro só vale em violência real (uma luta de treino não conta), o que é decisão
 * da mesa.
 */
const PODER = "Sede de Batalha";
const FLAG = "sedeDeBatalha";
const temPoder = (actor) => actor?.items?.some((i) => i.type === "poder" && i.name === PODER);
const nivel = (actor) => Number(actor.system?.attributes?.nivel?.value) || 1;
const ganhos = (actor, combate) => {
	const f = actor.getFlag(MODULE_ID, FLAG);
	return f?.combate === combate ? Number(f.ganhos) || 0 : 0;
};

async function cartao(actor, combat) {
	const ja = ganhos(actor, combat.id);
	const max = nivel(actor);
	if (ja >= max) return;
	const donos = game.users.filter((u) => actor.testUserPermission(u, "OWNER")).map((u) => u.id);
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor }),
		whisper: donos,
		content: `<div class="t20c-aviso-nivel"><p><strong>${PODER}</strong>: início do turno em combate (${ja}/${max} PM nesta cena).</p><button type="button" data-t20c-sede="${actor.uuid}" data-combate="${combat.id}"><i class="fa-solid fa-fire"></i> Violência real: +1 PM temporário</button></div>`
	});
}

async function receber(message, botao) {
	const actor = await fromUuid(botao.dataset.t20cSede);
	if (!actor?.isOwner) return ui.notifications.warn("Só o dono do personagem usa esse botão.");
	if (message.getFlag(MODULE_ID, "usado")) return ui.notifications.info("O PM deste turno já foi recebido.");
	const combate = botao.dataset.combate;
	const ja = ganhos(actor, combate);
	if (ja >= nivel(actor)) return ui.notifications.info(`${actor.name} já ganhou o máximo de PM da ${PODER} nesta cena.`);
	await message.setFlag(MODULE_ID, "usado", true);
	await actor.update({ "system.attributes.pm.temp": (Number(actor.system.attributes.pm.temp) || 0) + 1, [`flags.${MODULE_ID}.${FLAG}`]: { combate, ganhos: ja + 1 } });
	ui.notifications.info(`${actor.name}: +1 PM temporário (${PODER}, ${ja + 1}/${nivel(actor)}).`);
}

export default {
	id: "sedeDeBatalha",
	name: "Sede de Batalha (Guerra Artoniana)",
	hint: "No início do turno de quem tem Sede de Batalha (Keenn), um cartão para os donos traz o botão de +1 PM temporário, até o nível por combate.",
	init() {
		Hooks.on("updateCombat", (combat, changes) => {
			if (!combat.started || !("turn" in changes || "round" in changes)) return;
			const actor = combat.combatant?.actor;
			if (!temPoder(actor) || !executaAqui(actor)) return;
			cartao(actor, combat).catch((error) => warn("Falha no cartão da Sede de Batalha.", error));
		});
		Hooks.on("renderChatMessageHTML", (message, html) => {
			const botao = html.querySelector?.("[data-t20c-sede]");
			if (botao) botao.addEventListener("click", () => receber(message, botao).catch((error) => warn("Falha na Sede de Batalha.", error)));
		});
	}
};
