import { MODULE_ID } from "../constants.mjs";
import { executaAqui } from "../fixes/poderes-automaticos.mjs";
import { aoPedido, modoDoChat, pedirAoMestre, travado, warn, wrap } from "../util.mjs";
import { opcional } from "./config.mjs";

/**
 * Complicações (Heróis de Arton p. 282–287). Na criação, uma complicação (geral ou da classe do 1º nível) dá um poder
 * geral a mais. Aqui fica o que vale durante o jogo:
 * - complicação de classe: o poder extra só vale com pelo menos metade dos níveis nessa classe (os efeitos dele são
 *   desligados e ele não pode ser usado enquanto não);
 * - comportamentais (†): violar tira todos os PM, que só voltam a partir do dia seguinte (no próximo descanso);
 * - rolagens do início das cenas de risco (Amaldiçoado, Assombrado, Covarde, Cria de Nimb), do início do turno
 *   (Coragem Líquida) e de quem lança magia divina (Divindade Exigente);
 * - condições permanentes (Vagaroso: lento; Fracote: fraco), mesmo para quem é imune;
 * - Emotivo: bônus numéricos de efeitos vindos de outros personagens não valem;
 * - Superação (p. 287): no 11º nível, a complicação sai e o poder fica.
 */
const sem = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const nomeDe = (item) => sem(item?.name).replace(/\s*†\s*$/, "");

export const ehComplicacao = (p) => p?.type === "poder" && (p.system?.tipo === "complicacao" || /^complica/i.test(String(p.system?.subtipo ?? "").trim()));

/** Classe da complicação (nome normalizado) ou null para as gerais. "Complicação do Clérigo" → "clerigo". */
export function classeDaComplicacao(p) {
	const s = String(p?.system?.subtipo ?? "").trim();
	if (!s || /^complica[cç][aã]o$/i.test(s)) return null;
	const m = s.match(/^complica[cç][aã]o d[oae]s?\s+(.+)$/i);
	return sem(m ? m[1] : s);
}

/** Complicações comportamentais (marcadas com † no livro). */
export const COMPORTAMENTAIS = new Set(["impio", "crise de fe", "de peito aberto", "totem gigante", "falastrao", "tosco", "honra de ladrao", "firula"]);

/** As duas que faltam no compêndio (HdA p. 284): o módulo cria a partir de uma complicação de modelo. */
export const COMPLICACOES_EXTRAS = [
	{ id: "emotivo", nome: "Emotivo", sub: "Bônus de outros personagens não valem para você", descricao: "<p>Fadado a sofrer, você não se beneficia de efeitos que deem bônus numéricos (em atributos, testes, Defesa etc.) usados por outros personagens.</p><p><em>Complicação (Heróis de Arton, p. 284). Com as regras opcionais ligadas, o módulo ignora esses bônus na sua ficha.</em></p>" },
	{ id: "paladar-infantil", nome: "Paladar Infantil", sub: "Sem pratos nem poções; –2 em Carisma à mesa", descricao: "<p>Você é chato para comer: não se beneficia de itens de alimentação nem de poções, e sofre –2 em perícias baseadas em Carisma em situações sociais em torno de uma refeição (um banquete, uma noite na taverna).</p><p><em>Complicação (Heróis de Arton, p. 284).</em></p>" }
];

/** Rolagens no início de cada cena de risco: [nome, dado, resultado que pega, condição, texto]. */
const INICIO_DE_CENA = [
	["amaldicoado", "1d6", (r) => r === 1, "semPM", "não consegue usar PM nesta cena"],
	["assombrado", "1d6", (r) => r % 2 === 1, "alquebrado", "fica alquebrado até o fim da cena"],
	["covarde", "1d6", (r) => r % 2 === 1, "abalado", "fica abalado até o fim da cena"],
	["cria de nimb", "1d6", (r) => r === 1, "confuso", "fica confuso"],
	// Complicação de idade (Idades Variadas, p. 290): na primeira rodada, ímpar deixa surpreendido.
	["desatento", "1d6", (r) => r % 2 === 1, "surpreendido", "fica surpreendido na primeira rodada"]
];

/** O cartão de cena serve às duas regras (as complicações de idade são complicações comuns). */
const cenaLigada = () => opcional("complicacoes") || opcional("idades");

const complicacoesDo = (actor) => (actor?.items ?? []).filter((i) => ehComplicacao(i) || i.getFlag?.(MODULE_ID, "complicacao"));
const temComplicacao = (actor, nome) => complicacoesDo(actor).some((i) => nomeDe(i) === nome);

/* -------------------------------------------- metade dos níveis */

/** Níveis do personagem na classe do 1º nível (o criador guarda o nome dela, já normalizado, na flag do poder). */
function niveisNaClasse(actor, classe) {
	let n = 0;
	for (const item of actor.items) {
		if (item.type !== "classe") continue;
		const nome = sem(item.name);
		if (nome === classe) n += Number(item.system?.niveis) || 0;
	}
	return n;
}

/** Liga ou desliga o poder extra das complicações de classe conforme a regra da metade dos níveis. */
async function conferirMetade(actor) {
	if (!opcional("complicacoes") || !actor) return;
	const total = Number(actor.system?.attributes?.nivel?.value) || 0;
	for (const item of actor.items) {
		const info = item.getFlag(MODULE_ID, "daComplicacao");
		if (!info?.classe) continue;
		const vale = niveisNaClasse(actor, info.classe) * 2 >= total;
		const suspenso = Boolean(item.getFlag(MODULE_ID, "suspensoPelaComplicacao"));
		if (vale !== suspenso) continue;
		const efeitos = item.effects.filter((e) => (vale ? e.getFlag(MODULE_ID, "suspensoPelaComplicacao") : !e.disabled));
		if (efeitos.length) await item.updateEmbeddedDocuments("ActiveEffect", efeitos.map((e) => ({ _id: e.id, disabled: !vale, [`flags.${MODULE_ID}.suspensoPelaComplicacao`]: !vale })));
		await item.setFlag(MODULE_ID, "suspensoPelaComplicacao", !vale);
		await ChatMessage.create({
			speaker: ChatMessage.getSpeaker({ actor }),
			whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id).concat(game.users.filter((u) => actor.testUserPermission(u, "OWNER")).map((u) => u.id)),
			content: vale
				? `<p><strong>${actor.name}</strong>: <strong>${item.name}</strong> volta a valer (metade dos níveis em ${info.nomeClasse ?? info.classe} de novo).</p>`
				: `<p><strong>${actor.name}</strong>: <strong>${item.name}</strong> fica suspenso. É o poder da complicação de ${info.nomeClasse ?? info.classe}, que só vale com pelo menos metade dos níveis nessa classe (Heróis de Arton, p. 282).</p>`
		});
	}
}

/* -------------------------------------------- violação (†) */

const FLAG_VIOLACAO = "violouComplicacao";

async function violar(actor, complicacao) {
	await actor.update({ "system.attributes.pm.value": 0 });
	if (!actor.effects.some((e) => e.getFlag(MODULE_ID, FLAG_VIOLACAO))) {
		await actor.createEmbeddedDocuments("ActiveEffect", [{
			name: `Violou ${complicacao}: sem PM até amanhã`,
			img: "icons/svg/downgrade.svg",
			transfer: false,
			description: "<p>Perdeu todos os PM por violar uma complicação comportamental e só pode recuperá-los a partir do próximo dia (Heróis de Arton, p. 282). Sai no próximo descanso.</p>",
			flags: { [MODULE_ID]: { [FLAG_VIOLACAO]: true, acabaNoDescanso: true } }
		}]);
	}
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> violou <strong>${complicacao}</strong> e perdeu todos os PM. Só recupera a partir do próximo dia.</p>`, ...modoDoChat() });
}

/* -------------------------------------------- início de cena */

function linhasDeCena(actor) {
	return INICIO_DE_CENA.filter(([nome]) => temComplicacao(actor, nome));
}

/** Cartão do início de uma cena de risco, com um botão por rolagem pendente. */
export async function cartaoDeCena(atores, titulo = "Início de cena de risco") {
	if (!cenaLigada()) return null;
	const linhas = [];
	for (const actor of atores) {
		for (const [nome, dado] of linhasDeCena(actor)) {
			const item = complicacoesDo(actor).find((i) => nomeDe(i) === nome);
			linhas.push(`<li><strong>${actor.name}</strong> — ${item?.name ?? nome} <button type="button" data-t20c-cena="${actor.uuid}" data-complicacao="${nome}" style="width:auto"><i class="fa-solid fa-dice"></i> ${dado}</button></li>`);
		}
		if (temComplicacao(actor, "firula")) linhas.push(`<li><strong>${actor.name}</strong> — Firula: na primeira rodada gasta uma ação padrão se apresentando.</li>`);
	}
	if (!linhas.length) return null;
	return ChatMessage.create({
		speaker: { alias: "Complicações" },
		content: `<div class="t20c-cartao-cena"><h3>${titulo}</h3><ul>${linhas.join("")}</ul><p><small>Heróis de Arton, p. 282–285.</small></p></div>`,
		flags: { [MODULE_ID]: { cena: true } }
	});
}

async function rolarCena(message, botao) {
	const actor = await fromUuid(botao.dataset.t20cCena);
	const nome = botao.dataset.complicacao;
	const regra = INICIO_DE_CENA.find(([n]) => n === nome);
	if (!actor || !regra) return;
	if (!actor.isOwner) return ui.notifications.warn("Só o dono do personagem ou o mestre rola isso.");
	const chave = `${actor.id}:${nome}`;
	if ((message.getFlag(MODULE_ID, "rolados") ?? []).includes(chave)) return ui.notifications.info("Já foi rolado.");
	await travado(`cena:${message.id}:${chave}`, async () => {
		const [, dado, pega, condicao, texto] = regra;
		const r = await new Roll(dado).evaluate();
		const pegou = pega(r.total);
		await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${actor.name}: ${nome} (${pegou ? texto : "nada acontece"})` });
		if (pegou) await aplicarCondicaoDeCena(actor, condicao, nome);
		const rolados = [...(message.getFlag(MODULE_ID, "rolados") ?? []), chave];
		if (message.isOwner) await message.setFlag(MODULE_ID, "rolados", rolados);
		else pedirAoMestre("complicacaoRolada", { mensagem: message.id, chave });
	});
}

/** Condição até o fim da cena (vale mesmo para quem é imune: a complicação manda). */
async function aplicarCondicaoDeCena(actor, condicao, nome) {
	if (condicao === "semPM") {
		await actor.createEmbeddedDocuments("ActiveEffect", [{
			name: "Amaldiçoado: sem PM nesta cena",
			img: "icons/svg/cancel.svg",
			transfer: false,
			duration: { expiry: "sceneEnd" },
			description: "<p>Não consegue usar pontos de mana nesta cena (complicação Amaldiçoado).</p>",
			flags: { [MODULE_ID]: { semPM: true, complicacao: nome } }
		}]);
		return;
	}
	const status = CONFIG.statusEffects.find?.((s) => s.id === condicao) ?? CONFIG.statusEffects[condicao];
	if (!status) return;
	const efeito = await ActiveEffect.implementation.fromStatusEffect(condicao);
	const dados = efeito.toObject();
	// Surpreendido do Desatento vale só na primeira rodada; o resto, até o fim da cena.
	dados.duration = condicao === "surpreendido" ? { ...(dados.duration ?? {}), value: 1, units: "rounds", expiry: "turnEnd" } : { ...(dados.duration ?? {}), expiry: "sceneEnd" };
	// Vale mesmo para quem é imune (a complicação manda): o sistema respeita flags.tormenta20.ignoreImunity.
	foundry.utils.setProperty(dados, "flags.tormenta20.ignoreImunity", true);
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.complicacao`, nome);
	await actor.createEmbeddedDocuments("ActiveEffect", [dados], { t20cIgnoraImunidade: true });
}

/* -------------------------------------------- condições permanentes */

const PERMANENTES = { vagaroso: "lento", fracote: "fraco" };

async function condicaoPermanente(item, ligar) {
	const actor = item.parent;
	const condicao = PERMANENTES[nomeDe(item)];
	if (!actor || !condicao) return;
	const atual = actor.effects.filter((e) => e.getFlag(MODULE_ID, "condicaoDaComplicacao") === item.id);
	if (!ligar) {
		if (atual.length) await actor.deleteEmbeddedDocuments("ActiveEffect", atual.map((e) => e.id));
		return;
	}
	if (atual.length) return;
	const efeito = await ActiveEffect.implementation.fromStatusEffect(condicao);
	const dados = efeito.toObject();
	dados.name = `${dados.name} (${item.name})`;
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.condicaoDaComplicacao`, item.id);
	foundry.utils.setProperty(dados, "flags.tormenta20.ignoreImunity", true);
	await actor.createEmbeddedDocuments("ActiveEffect", [dados], { t20cIgnoraImunidade: true });
}

/* -------------------------------------------- Emotivo */

/** O efeito veio de outro personagem (magia, poder ou item de outra ficha)? */
function deOutroPersonagem(efeito, actor) {
	if (!efeito?.origin || efeito.parent !== actor) return false;
	try {
		const origem = foundry.utils.fromUuidSync(efeito.origin, { strict: false });
		const dono = origem?.documentName === "Actor" ? origem : origem?.actor ?? origem?.parent;
		return Boolean(dono && dono.documentName === "Actor" && dono.id !== actor.id);
	} catch {
		return false;
	}
}

/* -------------------------------------------- Superação */

async function superar(actor, item) {
	const nivel = Number(actor.system?.attributes?.nivel?.value) || 0;
	if (nivel < 11) return ui.notifications.warn("Superação: só a partir do 11º nível (patamar campeão).");
	const custo = 100 * nivel;
	const dinheiro = Number(actor.system?.dinheiro?.tp) || 0;
	const ok = await foundry.applications.api.DialogV2.confirm({
		window: { title: `Superar ${item.name}` },
		content: `<p>Para superar a complicação, ${actor.name} precisa ter feito a ação em jogo combinada com o mestre (algo do tamanho de uma admissão em distinção) e passado num treinamento, sem receber o benefício dele (Heróis de Arton, p. 287).</p><p>Custo: <strong>T$ ${custo}</strong> (tem T$ ${dinheiro}). A complicação sai da ficha e o poder que ela deu fica.</p>`
	});
	if (!ok) return;
	if (dinheiro < custo) return ui.notifications.warn(`${actor.name} não tem T$ ${custo}.`);
	await actor.update({ "system.dinheiro.tp": dinheiro - custo });
	// O poder extra fica, e sem a regra da metade dos níveis.
	for (const poder of actor.items.filter((i) => i.getFlag(MODULE_ID, "daComplicacao"))) {
		const suspensos = poder.effects.filter((e) => e.getFlag(MODULE_ID, "suspensoPelaComplicacao"));
		if (suspensos.length) await poder.updateEmbeddedDocuments("ActiveEffect", suspensos.map((e) => ({ _id: e.id, disabled: false, [`flags.${MODULE_ID}.suspensoPelaComplicacao`]: false })));
		await poder.update({ [`flags.${MODULE_ID}.daComplicacao.classe`]: null, [`flags.${MODULE_ID}.suspensoPelaComplicacao`]: false });
	}
	await actor.deleteEmbeddedDocuments("Item", [item.id]);
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> superou <strong>${item.name}</strong> (T$ ${custo}). O poder da complicação fica.</p>` });
}

/* -------------------------------------------- registro */

export default {
	init() {
		// Poder da complicação de classe suspenso: não pode ser usado.
		wrap("CONFIG.Item.documentClass.prototype.roll", function (wrapped, ...args) {
			if (opcional("complicacoes") && this.getFlag?.(MODULE_ID, "suspensoPelaComplicacao")) {
				ui.notifications.warn(`${this.name} está suspenso: é o poder da complicação de classe, e menos da metade dos níveis de ${this.actor?.name ?? "personagem"} está nessa classe.`);
				return null;
			}
			// Amaldiçoado (1 no início da cena): não usa PM nesta cena.
			if (opcional("complicacoes") && Number(this.system?.ativacao?.custo) > 0 && this.actor?.effects.some((e) => e.getFlag(MODULE_ID, "semPM") && !e.disabled)) {
				ui.notifications.warn(`${this.actor.name} está amaldiçoado nesta cena e não consegue usar pontos de mana.`);
				return null;
			}
			return wrapped(...args);
		});
		// Cartão da complicação: botão de violação (†) e de superação.
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			const resultado = await wrapped(config, ...args);
			try {
				if (opcional("complicacoes") && this.actor && ehComplicacao(this)) {
					const botoes = [];
					if (COMPORTAMENTAIS.has(nomeDe(this))) botoes.push(`<button type="button" data-t20c-violar="${this.actor.uuid}" data-nome="${foundry.utils.escapeHTML(this.name)}" style="width:auto"><i class="fa-solid fa-heart-crack"></i> Violou: perde todos os PM</button>`);
					if ((Number(this.actor.system?.attributes?.nivel?.value) || 0) >= 11) botoes.push(`<button type="button" data-t20c-superar="${this.uuid}" style="width:auto"><i class="fa-solid fa-mountain-sun"></i> Superar (T$ 100 por nível)</button>`);
					if (botoes.length) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: this.actor }), content: `<p><strong>${this.name}</strong></p><p>${botoes.join(" ")}</p>`, ...modoDoChat() });
				}
			} catch (error) {
				warn("Falha no cartão da complicação.", error);
			}
			return resultado;
		});
		// Divindade Exigente: lançou magia divina, rola 1d6; com 1, frustrado (cumulativo). O livro diz 1d6 (o compêndio, 1d4).
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			const resultado = await wrapped(config, ...args);
			try {
				const actor = this.actor;
				if (opcional("complicacoes") && actor && this.type === "magia" && this.system?.tipo === "div" && Array.isArray(config.options?.effects) && temComplicacao(actor, "divindade exigente")) {
					const r = await new Roll("1d6").evaluate();
					await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Divindade Exigente (${r.total === 1 ? "fica frustrado" : "nada acontece"})` });
					if (r.total === 1) await actor.toggleStatusEffect("frustrado", { active: true });
				}
			} catch (error) {
				warn("Falha na Divindade Exigente.", error);
			}
			return resultado;
		});
		// Emotivo: bônus numérico de efeito vindo de outro personagem não vale.
		wrap("CONFIG.ActiveEffect.documentClass.applyChange", function (wrapped, targetDoc, change, ...args) {
			try {
				if (opcional("complicacoes") && targetDoc?.documentName === "Actor" && temComplicacao(targetDoc, "emotivo") && change?.type === "add" && Number(change.value) > 0 && deOutroPersonagem(change.effect, targetDoc)) return undefined;
			} catch (error) {
				warn("Falha no Emotivo.", error);
			}
			return wrapped(targetDoc, change, ...args);
		});
		// PM bloqueados: violação (até o descanso) e Amaldiçoado (até o fim da cena).
		Hooks.on("preUpdateActor", (actor, changes) => {
			if (!opcional("complicacoes")) return;
			const novo = foundry.utils.getProperty(changes, "system.attributes.pm.value");
			if (novo === undefined || Number(novo) <= (Number(actor.system?.attributes?.pm?.value) || 0)) return;
			if (actor.effects.some((e) => e.getFlag(MODULE_ID, FLAG_VIOLACAO))) {
				foundry.utils.setProperty(changes, "system.attributes.pm.value", actor.system.attributes.pm.value);
				ui.notifications.info(`${actor.name} violou uma complicação e só recupera PM a partir do próximo dia.`);
			}
		});
		Hooks.on("renderChatMessageHTML", (message, html) => {
			for (const botao of html.querySelectorAll?.("[data-t20c-violar]") ?? []) {
				botao.addEventListener("click", async () => {
					const actor = await fromUuid(botao.dataset.t20cViolar);
					if (!actor?.isOwner) return ui.notifications.warn("Só o dono do personagem ou o mestre.");
					await travado(`violar:${message.id}`, () => violar(actor, botao.dataset.nome));
				});
			}
			for (const botao of html.querySelectorAll?.("[data-t20c-superar]") ?? []) {
				botao.addEventListener("click", async () => {
					const item = await fromUuid(botao.dataset.t20cSuperar);
					if (!item?.actor?.isOwner) return ui.notifications.warn("Só o dono do personagem ou o mestre.");
					await travado(`superar:${item.uuid}`, () => superar(item.actor, item));
				});
			}
			for (const botao of html.querySelectorAll?.("[data-t20c-cena]") ?? []) {
				if ((message.getFlag(MODULE_ID, "rolados") ?? []).includes(`${botao.dataset.t20cCena.split(".").at(-1)}:${botao.dataset.complicacao}`)) botao.disabled = true;
				botao.addEventListener("click", () => rolarCena(message, botao).catch((error) => warn("Falha na rolagem da complicação.", error)));
			}
		});
		aoPedido("complicacaoRolada", async (dados) => {
			const message = game.messages.get(dados.mensagem);
			if (!message?.getFlag(MODULE_ID, "cena")) return;
			await message.setFlag(MODULE_ID, "rolados", [...new Set([...(message.getFlag(MODULE_ID, "rolados") ?? []), String(dados.chave)])]);
		});
		// Combate começa: cartão com as rolagens de início de cena.
		Hooks.on("combatStart", (combat) => {
			if (!game.user.isActiveGM || !cenaLigada()) return;
			const atores = [...new Set(combat.combatants.map((c) => c.actor).filter((a) => a?.type === "character"))];
			cartaoDeCena(atores, "Início do combate").catch((error) => warn("Falha no cartão de início de cena.", error));
		});
		// Coragem Líquida: no início do turno, em cena de risco.
		Hooks.on("combatTurnChange", (combat) => {
			if (!game.user.isActiveGM || !opcional("complicacoes")) return;
			const actor = combat.combatant?.actor;
			if (!actor || !temComplicacao(actor, "coragem liquida")) return;
			(async () => {
				const r = await new Roll("1d4").evaluate();
				await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Coragem Líquida (${r.total === 1 ? "gasta uma ação de movimento bebendo; sem bebida, fica pasmo nesta rodada" : "nada acontece"})` });
			})().catch((error) => warn("Falha na Coragem Líquida.", error));
		});
		// Metade dos níveis: confere quando os níveis mudam.
		const conferir = (actor) => actor && executaAqui(actor) && conferirMetade(actor).catch((error) => warn("Falha na regra da complicação de classe.", error));
		Hooks.on("updateItem", (item, changes) => item.type === "classe" && foundry.utils.hasProperty(changes, "system.niveis") && conferir(item.parent));
		Hooks.on("createItem", (item) => {
			if (item.type === "classe") conferir(item.parent);
			if (opcional("complicacoes") && ehComplicacao(item) && item.parent && executaAqui(item.parent)) condicaoPermanente(item, true).catch((error) => warn("Falha na condição da complicação.", error));
		});
		Hooks.on("deleteItem", (item) => {
			if (item.type === "classe") conferir(item.parent);
			if (ehComplicacao(item) && item.parent && executaAqui(item.parent)) condicaoPermanente(item, false).catch((error) => warn("Falha na condição da complicação.", error));
		});
	}
};
