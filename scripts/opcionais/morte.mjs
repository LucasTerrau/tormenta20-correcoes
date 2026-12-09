import { MODULE_ID } from "../constants.mjs";
import { modoDoChat, warn, wrap } from "../util.mjs";
import { opcional } from "./config.mjs";

/**
 * Regras opcionais de morte (Heróis de Arton p. 300–302), ligadas à correção "0 PV e morte":
 * - Morte Alternativa (só personagens dos jogadores): sem PV negativos; com 0 PV o personagem fica inconsciente e
 *   moribundo. No início do turno, e sempre que sofre dano moribundo, faz o teste de morte (Constituição, CD 10 + 2 por
 *   vez além da primeira que ficou moribundo na cena + 2 por teste já feito na cena) e consulta a Tabela 4-5.
 * - Lesões: chegar a 0 PV dá uma lesão (–2 cumulativo em perícias), que só sai com descanso (uma por noite, duas com
 *   cuidados prolongados). Ferimento Permanente troca a lesão por –1 permanente num atributo (1d6).
 * - Desafiando a Morte: ninguém morre; no limite de PV negativos o personagem fica fora de jogo até a próxima cena
 *   (opção cruel: perde 1 ponto de atributo). Quem declarou que está desafiando a morte ganha +2 no limite de PM e
 *   2d6 PM temporários por patamar até o fim da cena, mas morre de verdade se chegar ao limite nessa cena.
 */
const PV = "system.attributes.pv.value";
const ATRIBUTO_D6 = { 1: "for", 2: "des", 3: "con", 4: "int", 5: "sab", 6: "car" };
const NOME = { for: "Força", des: "Destreza", con: "Constituição", int: "Inteligência", sab: "Sabedoria", car: "Carisma" };

const moribundo = (actor) => actor?.effects.find((e) => e.getFlag(MODULE_ID, "moribundo"));
const desafiando = (actor) => actor?.effects.find((e) => e.getFlag(MODULE_ID, "desafiandoAMorte") && !e.disabled);
const alternativa = (actor) => opcional("morteAlternativa") && actor?.type === "character";
const cenaAtual = () => game.combat?.id ?? canvas?.scene?.id ?? "sem-cena";

async function ligar(actor, status, ativo) {
	if (actor.statuses?.has(status) === ativo || !CONFIG.statusEffects?.some?.((s) => s.id === status)) return;
	await actor.toggleStatusEffect(status, { active: ativo });
}

async function marcarDerrotado(actor) {
	for (const c of game.combat?.combatants ?? []) if (c.actor === actor && !c.isDefeated) await c.update({ defeated: true });
}

/* -------------------------------------------- lesões e ferimentos permanentes */

export const lesoesDe = (actor) => Number(actor?.effects.find((e) => e.getFlag(MODULE_ID, "lesoes"))?.getFlag(MODULE_ID, "lesoes")) || 0;

async function definirLesoes(actor, n) {
	const ef = actor.effects.find((e) => e.getFlag(MODULE_ID, "lesoes"));
	if (n <= 0) return ef?.delete();
	const dados = {
		name: `Lesões (${n})`,
		img: "icons/svg/blood.svg",
		description: `<p>${n === 1 ? "Uma lesão" : `${n} lesões`}: –${2 * n} em testes de perícias. Recupera uma lesão por noite de sono${opcional("morteAlternativa") ? " em condição normal ou melhor" : ""} (duas com cuidados prolongados). Heróis de Arton p. 301.</p>`,
		system: { changes: [{ key: "system.modificadores.pericias.geral", type: "add", value: String(-2 * n) }] },
		flags: { [MODULE_ID]: { lesoes: n } }
	};
	if (ef) await ef.update(dados);
	else await actor.createEmbeddedDocuments("ActiveEffect", [dados]);
}

/** Uma lesão, ou um ferimento permanente se o mestre escolheu a variante. */
export async function ferir(actor, motivo) {
	if (opcional("lesoes") === "ferimentos") {
		const r = await new Roll("1d6").evaluate();
		const k = ATRIBUTO_D6[r.total];
		await actor.createEmbeddedDocuments("ActiveEffect", [{
			name: `Ferimento permanente: –1 em ${NOME[k]}`,
			img: "icons/svg/bones.svg",
			description: `<p>Perdeu 1 ponto permanente de ${NOME[k]} (${motivo}). Só as magias Desejo ou Intervenção Divina curam, uma vez cada ao longo da vida (Heróis de Arton p. 301). O mestre pode trocar por uma complicação coerente.</p>`,
			system: { changes: [{ key: `system.atributos.${k}.bonus`, type: "add", value: "-1" }] },
			flags: { [MODULE_ID]: { ferimentoPermanente: k } }
		}]);
		await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Ferimento permanente (${motivo}): perde 1 ponto de ${NOME[k]}.` });
		return;
	}
	const n = lesoesDe(actor) + 1;
	await definirLesoes(actor, n);
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> sofre uma lesão (${motivo}): agora tem ${n}, –${2 * n} em testes de perícias.</p>` });
}

/* -------------------------------------------- Morte Alternativa */

/** Contadores da cena: vezes que ficou moribundo e testes de morte feitos. */
function contadores(actor) {
	const c = actor.getFlag(MODULE_ID, "morteNaCena");
	return c?.cena === cenaAtual() ? c : { cena: cenaAtual(), vezes: 0, testes: 0 };
}
const cdDoTeste = (c) => 10 + 2 * Math.max(0, c.vezes - 1) + 2 * c.testes;

async function ficarMoribundo(actor) {
	const c = contadores(actor);
	c.vezes += 1;
	await actor.setFlag(MODULE_ID, "morteNaCena", c);
	await ligar(actor, "inconsciente", true);
	await ligar(actor, "sangrando", false);
	if (!moribundo(actor)) {
		await actor.createEmbeddedDocuments("ActiveEffect", [{
			name: "Moribundo",
			img: "icons/svg/skull.svg",
			description: "<p>No início do turno, e sempre que sofrer dano, faz um teste de Constituição (Tabela 4-5). Sai da condição ao recuperar 1 PV ou receber primeiros socorros (Cura contra a CD atual do teste). Heróis de Arton p. 300.</p>",
			flags: { [MODULE_ID]: { moribundo: true } }
		}]);
	}
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> cai com 0 PV, inconsciente e moribundo. Teste de morte: Constituição CD ${cdDoTeste(c)}. Primeiros socorros: Cura CD ${cdDoTeste(c)}.</p>` });
}

async function sairDeMoribundo(actor) {
	const ef = moribundo(actor);
	if (ef) await ef.delete();
}

/** Teste de morte (Tabela 4-5). */
export async function testeDeMorte(actor, motivo = "início do turno") {
	if (!moribundo(actor)) return;
	const c = contadores(actor);
	const cd = cdDoTeste(c);
	const shiftKey = game.settings.get("tormenta20", "UsageConfig") === "default";
	const teste = await actor.rollAtributo("con", { event: { shiftKey }, message: false });
	if (!teste) return;
	c.testes += 1;
	await actor.setFlag(MODULE_ID, "morteNaCena", c);
	const natural = teste.dice?.find((d) => d.faces === 20)?.total;
	let margem = teste.total - cd;
	if (natural === 20) margem = Math.max(margem, 0);
	if (natural === 1) margem = Math.min(margem, -1);
	let resultado;
	if (margem <= -10) resultado = "falhou por 10 ou mais: morre";
	else if (margem <= -5) resultado = `falhou por 5 ou mais: ${opcional("lesoes") === "ferimentos" ? "ferimento permanente" : "uma lesão"}, continua moribundo`;
	else if (margem < 0) resultado = "falhou: continua moribundo";
	else if (margem < 5) resultado = "passou: deixa de ser moribundo e acorda em 1d4 horas com 1 PV";
	else resultado = "passou por 5 ou mais: deixa de ser moribundo e acorda com 1 PV";
	await teste.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Teste de morte (${motivo}), Constituição CD ${cd}: ${resultado}` }, modoDoChat());
	if (margem <= -10) {
		await sairDeMoribundo(actor);
		await ligar(actor, "morto", true);
		await marcarDerrotado(actor);
	} else if (margem <= -5) await ferir(actor, "teste de morte");
	else if (margem >= 0) {
		await sairDeMoribundo(actor);
		const horas = margem < 5 ? (await new Roll("1d4").evaluate()).total : 0;
		await actor.update({ [PV]: Math.max(1, Number(actor.system.attributes.pv.value) || 0) }, { t20cAcordaDepois: horas > 0 });
		if (horas) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> está estável com 1 PV e acorda em ${horas} hora${horas > 1 ? "s" : ""}.</p>` });
	}
}

/* -------------------------------------------- Desafiando a Morte */

const PATAMAR_DADOS = (nivel) => (nivel <= 4 ? 2 : nivel <= 10 ? 4 : nivel <= 16 ? 6 : 8);

export async function desafiarAMorte(actor) {
	if (!opcional("desafiandoMorte")) return ui.notifications.warn("A regra Desafiando a Morte está desligada.");
	if (desafiando(actor)) return ui.notifications.info(`${actor.name} já está desafiando a morte nesta cena.`);
	const ok = await foundry.applications.api.DialogV2.confirm({
		window: { title: "Desafiar a morte" },
		content: `<p>Até o fim da cena, ${actor.name} ganha +2 no limite de gasto de PM e ${PATAMAR_DADOS(Number(actor.system.attributes.nivel.value) || 1)}d6 PM temporários. Mas se chegar ao limite de PV negativos nesta cena, morre de verdade.</p><p>Só vale numa cena com chance real de morrer; o mestre pode vetar (Heróis de Arton p. 301).</p>`
	});
	if (!ok) return;
	const dados = PATAMAR_DADOS(Number(actor.system.attributes.nivel.value) || 1);
	const r = await new Roll(`${dados}d6`).evaluate();
	await actor.createEmbeddedDocuments("ActiveEffect", [{
		name: "Desafiando a morte",
		img: "icons/svg/skull.svg",
		duration: { expiry: "sceneEnd" },
		description: "<p>+2 no limite de gasto de PM até o fim da cena. Se chegar ao limite de PV negativos nesta cena, morre de verdade.</p>",
		flags: { [MODULE_ID]: { desafiandoAMorte: true, limitePM: 2 } }
	}]);
	await actor.update({ "system.attributes.pm.temp": (Number(actor.system.attributes.pm.temp) || 0) + r.total });
	await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${actor.name} desafia a morte: +2 no limite de PM e ${r.total} PM temporários até o fim da cena.` });
}

/* -------------------------------------------- ponto de entrada (correção "0 PV e morte") */

/**
 * Chamado pela correção "0 PV e morte" a cada mudança de PV, antes da regra do livro básico.
 * @returns {Promise<boolean>} true quando a regra opcional cuidou de tudo (a básica não roda).
 */
export async function aoMudarPVOpcional(actor, antes, agora, { naoLetal = false, minimo = -10, options = {} } = {}) {
	// Lesões com a morte do livro básico: chegar a 0 PV dá uma lesão.
	if (opcional("lesoes") && opcional("lesoes") !== "nenhuma" && !alternativa(actor) && actor.type === "character" && antes > 0 && agora <= 0 && !naoLetal) await ferir(actor, "chegou a 0 PV");

	if (alternativa(actor)) {
		if (agora >= 1) {
			await sairDeMoribundo(actor);
			if (antes <= 0 && !options.t20cAcordaDepois) await ligar(actor, "inconsciente", false);
			await ligar(actor, "sangrando", false);
			return true;
		}
		if (naoLetal && antes > 0) {
			await ligar(actor, "inconsciente", true);
			if (agora < 0) await actor.update({ [PV]: 0 }, { t20cSemMorte: true });
			return true;
		}
		// Sem PV negativos: volta a 0.
		if (agora < 0) await actor.update({ [PV]: 0 }, { t20cSemMorte: true });
		if (antes > 0) await ficarMoribundo(actor);
		else if (agora < antes && moribundo(actor)) await testeDeMorte(actor, "sofreu dano");
		return true;
	}

	if (opcional("desafiandoMorte") && agora <= minimo && !desafiando(actor) && actor.type === "character") {
		await ligar(actor, "inconsciente", true);
		await ligar(actor, "sangrando", false);
		if (!actor.effects.some((e) => e.getFlag(MODULE_ID, "foraDeJogo"))) {
			await actor.createEmbeddedDocuments("ActiveEffect", [{
				name: "Fora de jogo até a próxima cena",
				img: "icons/svg/door-exit.svg",
				duration: { expiry: "sceneEnd" },
				description: "<p>Desafiando a Morte: o personagem não morre, mas fica fora de jogo até a próxima cena, mesmo que alguém tente curá-lo (Heróis de Arton p. 301).</p>",
				flags: { [MODULE_ID]: { foraDeJogo: true } }
			}]);
			let extra = "";
			if (opcional("desafiandoCruel")) {
				const r = await new Roll("1d6").evaluate();
				const k = ATRIBUTO_D6[r.total];
				await actor.createEmbeddedDocuments("ActiveEffect", [{ name: `Quase morreu: –1 em ${NOME[k]}`, img: "icons/svg/bones.svg", description: `<p>Opção cruel de Desafiando a Morte: perdeu 1 ponto permanente de ${NOME[k]}.</p>`, system: { changes: [{ key: `system.atributos.${k}.bonus`, type: "add", value: "-1" }] }, flags: { [MODULE_ID]: { ferimentoPermanente: k } } }]);
				extra = ` Perde 1 ponto permanente de ${NOME[k]} (1d6 = ${r.total}).`;
			}
			await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> chegou ao limite de PV negativos, mas não morre: fica fora de jogo até a próxima cena.${extra}</p>` });
		}
		return true;
	}
	return false;
}

/** Descanso: lesões saem (uma por noite, duas com cuidados prolongados). */
async function descansoLesoes(actor, { modificador = 1, curaCP = false } = {}) {
	const n = lesoesDe(actor);
	if (!n) return;
	if (opcional("morteAlternativa") && Number(modificador) < 1) return;
	await definirLesoes(actor, n - (curaCP ? 2 : 1));
}

export default {
	init() {
		wrap("CONFIG.Combat.documentClass.prototype._onStartTurn", async function (wrapped, combatant, ...args) {
			const resultado = await wrapped(combatant, ...args);
			try {
				const actor = combatant?.actor;
				if (actor && alternativa(actor) && moribundo(actor)) await testeDeMorte(actor);
			} catch (error) {
				warn("Falha no teste de morte.", error);
			}
			return resultado;
		});
		Hooks.on("t20cDescanso", (actor, dados) => {
			if (actor?.isOwner) descansoLesoes(actor, dados).catch((error) => warn("Falha ao recuperar lesões.", error));
		});
		// Botão "Desafiar a morte" na ficha, com a regra ligada e o personagem num combate.
		const mostrar = (actor) => opcional("desafiandoMorte") && actor?.type === "character" && actor.isOwner && game.combat?.combatants.some((c) => c.actor === actor);
		Hooks.on("getActorSheetHeaderButtons", (app, botoes) => {
			const actor = app.document ?? app.actor;
			if (mostrar(actor)) botoes.unshift({ label: "Desafiar a morte", class: "t20c-desafiar", icon: "fa-solid fa-skull", onclick: () => desafiarAMorte(actor) });
		});
		Hooks.on("getHeaderControlsActorSheetV2", (app, controles) => {
			if (mostrar(app.document)) controles.unshift({ label: "Desafiar a morte", icon: "fa-solid fa-skull", action: "t20cDesafiar", onClick: () => desafiarAMorte(app.document) });
		});
	}
};
