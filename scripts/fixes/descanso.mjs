import { MODULE_ID } from "../constants.mjs";
import { aoPedido, naFila, pedirAoMestre, wrap } from "../util.mjs";

/**
 * Regra (JdA p. 106): uma noite de descanso recupera PV e PM pelo nível: ruim, metade; normal, o nível;
 * confortável, o dobro; luxuosa, o triplo. Cuidados prolongados (Cura, p. 117): "aumenta sua
 * recuperação de PV em +1 por nível nesse dia". Pontos temporários "desaparecem no fim do dia" (p. 106).
 * Bugs: cuidados prolongados dobravam a recuperação de PV (em descanso luxuoso, 6× o nível); a opção
 * "Acompanhamento Médico (+1 PV/nível)" dobrava os PM; os pontos temporários não sumiam.
 * Correção: substitui ActorT20#descanso com as contas do livro; a opção de acompanhamento passa a fazer
 * o que o rótulo diz (+1 PV por nível).
 */
/** Categorias de descanso (JdA p. 106): ruim ½, normal 1, confortável 2, luxuosa 3 × o nível. */
const CATEGORIAS = [0.5, 1, 2, 3];
const subirCategoria = (m) => CATEGORIAS.find((c) => c > Number(m)) ?? Number(m);
const tem = (actor, nome) => actor.items.some((i) => i.name === nome);

async function descansar(actor, modificador = 1, modPV = 0, modPM = 0, curaCP = false, curaAC = false, toChat = true) {
	// Efeitos que duram "até o próximo dia" (violar uma complicação comportamental): saem antes de recuperar.
	const ateODia = actor.effects.filter((e) => e.getFlag(MODULE_ID, "acabaNoDescanso")).map((e) => e.id);
	if (ateODia.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ateODia);
	// "Pelo dia seguinte" (turno de guarda na masmorra): vale até o descanso depois deste.
	const amanha = actor.effects.filter((e) => e.getFlag(MODULE_ID, "acabaNoDescansoSeguinte"));
	for (const e of amanha) await e.update({ [`flags.${MODULE_ID}.acabaNoDescansoSeguinte`]: null, [`flags.${MODULE_ID}.acabaNoDescanso`]: true });
	const nivel = Number(actor.system.attributes?.nivel?.value) || 1;
	// Prato do aventureiro / Sopa de peixe (JdA p. 162): +1 PV ou PM por nível na próxima noite de sono.
	const refeicao = actor.getFlag(MODULE_ID, "refeicao") ?? {};
	const notas = [];
	// Sono Ruim (complicação de idade, HdA p. 290): a recuperação é sempre uma categoria pior; abaixo de ruim, 1 PV e 1 PM.
	const sonoRuim = tem(actor, "Sono Ruim");
	const categoriaOriginal = Number(modificador);
	let abaixoDeRuim = false;
	if (sonoRuim) {
		const i = CATEGORIAS.indexOf(Number(modificador));
		if (i > 0) modificador = CATEGORIAS[i - 1];
		else abaixoDeRuim = true;
		notas.push("Sono Ruim: uma categoria abaixo");
	}
	// Turno de guarda que falhou (Exploração de Masmorras, HdA p. 313): a recuperação cai uma categoria.
	const pior = actor.getFlag(MODULE_ID, "descansoPior");
	if (pior) {
		const i = CATEGORIAS.indexOf(Number(modificador));
		if (i > 0) modificador = CATEGORIAS[i - 1];
		else abaixoDeRuim = true;
		notas.push(`${pior}: uma categoria abaixo`);
	}
	// Herança de Vitalia (HdA): a recuperação de PV sobe uma categoria.
	let categoriaPV = Number(modificador);
	if (tem(actor, "Herança de Vitalia")) {
		categoriaPV = subirCategoria(categoriaPV);
		notas.push("Herança de Vitalia: PV uma categoria acima");
	}
	// Sucata (golem, Ameaças de Arton): cuidados prolongados com Ofício (artesão) dão +2 PV por nível (em vez de +1).
	const porCuidados = curaCP ? (tem(actor, "Sucata") ? 2 : 1) * nivel : 0;
	let pv = Math.floor(nivel * (categoriaPV + Number(modPV || 0))) + porCuidados + (curaAC ? nivel : 0) + (Number(refeicao.pv) || 0);
	let pm = Math.floor(nivel * (Number(modificador) + Number(modPM || 0))) + (Number(refeicao.pm) || 0);
	// Hedonista (complicação, HdA): luxuosa = nível; confortável = metade; normal ou ruim = 1 PV e 1 PM.
	if (tem(actor, "Hedonista")) {
		const m = Number(modificador);
		if (sonoRuim && categoriaOriginal < 2) notas.push("já era 1 PV e 1 PM: não recupera nada");
		const base = m >= 3 ? nivel : m >= 2 ? Math.floor(nivel / 2) : 1;
		pv = base + porCuidados + (curaAC ? nivel : 0) + (Number(refeicao.pv) || 0);
		pm = base + (Number(refeicao.pm) || 0);
		notas.push("Hedonista");
	}
	if (abaixoDeRuim) {
		// Já recuperava só 1 PV e 1 PM (Hedonista)? Com Sono Ruim, nada.
		const nada = tem(actor, "Hedonista") && categoriaOriginal < 2;
		pv = nada ? 0 : 1;
		pm = nada ? 0 : 1;
	}
	// Rato das Ruas (goblin, JdA): a recuperação nunca é inferior ao nível.
	if (tem(actor, "Rato das Ruas") && (pv < nivel || pm < nivel)) {
		pv = Math.max(pv, nivel);
		pm = Math.max(pm, nivel);
		notas.push("Rato das Ruas: no mínimo o nível");
	}
	await actor.update({ "system.attributes.pv.temp": 0, "system.attributes.pm.temp": 0, [`flags.${MODULE_ID}.refeicao`]: null, [`flags.${MODULE_ID}.descansoPior`]: null });
	await actor.modifyTokenAttribute("attributes.pv", pv, true, true);
	await actor.modifyTokenAttribute("attributes.pm", pm, true, true);
	const descricao = `${actor.name} recuperou ${pv} PV e ${pm} PM${notas.length ? ` (${notas.join("; ")})` : ""}.`;
	// Começa um novo dia (teste diário das doenças).
	Hooks.callAll("t20cDescanso", actor, { modificador: categoriaOriginal, curaCP });
	await opcoesDoDescanso(actor, Number(modificador), categoriaPV, nivel);
	if (!toChat) return descricao;
	const html = await foundry.applications.handlebars.renderTemplate("systems/tormenta20/templates/chat/chat-card.hbs", {
		item: { name: game.i18n.localize("T20.Rest"), img: "icons/svg/regen.svg" },
		system: { description: { value: `<p>${descricao}</p>` } }
	});
	await ChatMessage.create({ user: game.user.id, content: html });
	return descricao;
}

/**
 * Benefícios do descanso que dependem do jogador (regra por botão, nunca sozinha): cartão sussurrado ao dono.
 * - Aristocrata Dai'zenshi (origem, Atlas): sem testes de Enganação, Furtividade ou Ladinagem desde o último descanso,
 *   +1 PM temporário a cada dois níveis.
 * - Sono Reparador (Neruíte): dormindo em condição normal ou melhor, a recuperação de PV ou de PM sobe um passo.
 */
async function opcoesDoDescanso(actor, modificador, categoriaPV, nivel) {
	const botoes = [];
	if (actor.items.some((i) => /^Aristocrata Dai.zenshi$/.test(i.name)) && nivel >= 2) {
		botoes.push({ acao: "pmTemp", valor: Math.floor(nivel / 2), rotulo: `Não fiz testes de Enganação, Furtividade nem Ladinagem: +${Math.floor(nivel / 2)} PM temporários (Aristocrata Dai'zenshi)` });
	}
	if (tem(actor, "Sono Reparador") && modificador >= 1) {
		const extra = (de) => Math.floor(nivel * subirCategoria(de)) - Math.floor(nivel * de);
		if (extra(categoriaPV) > 0) botoes.push({ acao: "pv", valor: extra(categoriaPV), rotulo: `Sono Reparador: +${extra(categoriaPV)} PV (um passo acima)` });
		if (extra(modificador) > 0) botoes.push({ acao: "pm", valor: extra(modificador), rotulo: `Sono Reparador: +${extra(modificador)} PM (um passo acima)` });
	}
	if (!botoes.length) return;
	const donos = game.users.filter((u) => actor.testUserPermission(u, "OWNER")).map((u) => u.id);
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor }),
		whisper: donos,
		content: `<div class="t20c-aviso-nivel"><p><strong>${foundry.utils.escapeHTML(actor.name)}</strong>: benefícios do descanso.</p>${botoes.map((b) => `<button type="button" data-t20c-descanso="${b.acao}" data-valor="${b.valor}" data-ator="${actor.uuid}">${foundry.utils.escapeHTML(b.rotulo)}</button>`).join("")}${botoes.some((b) => b.acao !== "pmTemp") ? "<p><small>Sono Reparador: escolha PV ou PM (ou o sonho inspirador, +1d6 num teste, pela opção do poder).</small></p>" : ""}</div>`,
		flags: { [MODULE_ID]: { descanso: true } }
	});
}

/** Sono Reparador: PV ou PM, não os dois. */
const jaUsado = (usados, acao) => usados.includes(acao) || (["pv", "pm"].includes(acao) && usados.some((u) => ["pv", "pm"].includes(u)));

/**
 * Benefício do descanso, uma vez por cartão. A marca de "usado" é gravada antes do bônus: se ela não puder ser
 * gravada, nada é dado. Antes o bônus vinha primeiro, e o jogador que clicava no cartão do descanso do grupo (feito
 * pelo mestre, que é o autor) não conseguia marcar o botão: cada clique dava PV de novo.
 * @param {User} usuario  quem clicou (o mestre executa o pedido de um jogador)
 */
async function usarBeneficio(message, acao, usuario = game.user) {
	// Em fila por cartão: um segundo clique (ou o outro benefício do mesmo cartão) espera o primeiro e já vê o que ele
	// gravou. Os valores vêm do botão no próprio cartão, não do pedido.
	return naFila(`descanso:${message.id}`, async () => {
		const dados = dadosDoBotao(message, acao);
		if (!dados) return;
		const actor = await fromUuid(dados.ator);
		if (!actor?.testUserPermission(usuario, "OWNER")) return ui.notifications.warn("Só o dono do personagem usa esse botão.");
		const usados = message.getFlag(MODULE_ID, "usados") ?? [];
		if (jaUsado(usados, dados.acao)) return ui.notifications.info("Esse benefício já foi usado.");
		await message.setFlag(MODULE_ID, "usados", [...usados, dados.acao]);
		const valor = Number(dados.valor) || 0;
		if (dados.acao === "pmTemp") await actor.update({ "system.attributes.pm.temp": (Number(actor.system.attributes.pm.temp) || 0) + valor });
		else await actor.modifyTokenAttribute(`attributes.${dados.acao}`, valor, true, true);
		ui.notifications.info(`${actor.name}: ${dados.rotulo}`);
	});
}

/** Ação, valor e personagem do botão, lidos do cartão. */
function dadosDoBotao(message, acao) {
	const raiz = document.createElement("div");
	raiz.innerHTML = message.content ?? "";
	const botao = [...raiz.querySelectorAll("[data-t20c-descanso]")].find((b) => b.dataset.t20cDescanso === acao);
	return botao ? { acao, valor: botao.dataset.valor, ator: botao.dataset.ator, rotulo: botao.textContent.trim() } : null;
}

function clicarBeneficio(message, botao) {
	const acao = botao.dataset.t20cDescanso;
	if (jaUsado(message.getFlag(MODULE_ID, "usados") ?? [], acao)) return ui.notifications.info("Esse benefício já foi usado.");
	// Cartão de outro usuário (o descanso do grupo é feito pelo mestre): o mestre conectado grava e aplica.
	if (message.isOwner) return usarBeneficio(message, acao);
	if (!pedirAoMestre("beneficioDoDescanso", { mensagem: message.id, acao })) return ui.notifications.warn("Este cartão é do mestre: o benefício precisa de um mestre conectado.");
	botao.disabled = true;
}

export default {
	id: "descanso",
	name: "Descanso pelas contas do livro",
	hint: "Cuidados prolongados somam +1 PV por nível (não dobram); pontos de vida e mana temporários somem com o descanso (JdA p. 106 e 117). Poderes que mudam o descanso: Rato das Ruas, Herança de Vitalia, Hedonista, Sucata; Aristocrata Dai'zenshi e Sono Reparador por botão.",
	init() {
		wrap("CONFIG.Actor.documentClass.prototype.descanso", function (wrapped, ...args) {
			return descansar(this, ...args);
		});
		Hooks.on("renderChatMessageHTML", (message, html) => {
			const usados = message.getFlag(MODULE_ID, "usados") ?? [];
			for (const botao of html.querySelectorAll?.("[data-t20c-descanso]") ?? []) {
				if (jaUsado(usados, botao.dataset.t20cDescanso)) botao.disabled = true;
				botao.addEventListener("click", () => Promise.resolve(clicarBeneficio(message, botao)).catch((error) => console.error("tormenta20-correcoes | Falha no botão do descanso.", error)));
			}
		});
		aoPedido("beneficioDoDescanso", async (dados, usuario) => {
			const message = game.messages.get(dados.mensagem);
			if (message?.getFlag(MODULE_ID, "descanso")) await usarBeneficio(message, String(dados.acao), usuario);
		});
	}
};
