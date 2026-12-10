import { MODULE_ID } from "../constants.mjs";
import { aoPedido, pedirAoMestre, travado, warn, wrap } from "../util.mjs";
import { opcional } from "./config.mjs";
import { HDA } from "./dados-hda.mjs";
import { agilPelaRegraOpcional } from "../fixes/atributo-arma.mjs";

/**
 * Combate Avançado (Heróis de Arton p. 296–304):
 * - Efeitos Críticos: o acerto crítico ganha um cartão com o botão de rolar localização (1d10) e severidade (1d10 +
 *   modificador do multiplicador) na Tabela 4-4; o resultado tem o botão de aplicar no alvo (condições, ferimentos
 *   que são complicações leves/graves/permanentes, morte).
 * - Ataques Mirados: opções no diálogo do ataque (–5 perna, braço ou tronco; –10 cabeça); o cartão traz o efeito da
 *   parte mirada.
 * - Falhas Críticas: 1 natural no ataque ganha o botão da Tabela 4-6 (d100), com o efeito aplicável em quem atacou.
 * - RD Combinada: sem a regra, a RD de material (adamante, gelo eterno) da armadura e a do escudo não se somam; vale a
 *   maior. Com ela, somam.
 * - Cobertura Leve e Efeitos: a cobertura leve também dá +5 em Reflexos.
 * - Velha Ferida (complicação de idade): crítico sofrido deixa fraco (mesmo imune) e lembra o +1 no multiplicador.
 */
const EC = HDA.combate.mecanica.efeitos_criticos;
const FC = HDA.combate.mecanica.falhas_criticas;
const esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const sem = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const LOCAIS = { perna: "Perna", braco: "Braço", tronco: "Tronco", cabeca: "Cabeça" };
const COLUNAS = { corte: "Corte", impacto: "Impacto", perfuracao: "Perfuração", energia: "Energia" };
const MIRAS = {
	perna: { id: "t20cMiraPerna000", nome: "Mirar na perna (–5)", penalidade: -5 },
	braco: { id: "t20cMiraBraco000", nome: "Mirar no braço (–5)", penalidade: -5 },
	tronco: { id: "t20cMiraTronco00", nome: "Mirar no tronco (–5)", penalidade: -5 },
	cabeca: { id: "t20cMiraCabeca00", nome: "Mirar na cabeça (–10)", penalidade: -10 }
};

/** Coluna da Tabela 4-4 pelo tipo de dano. */
function coluna(tipo) {
	const t = sem(tipo);
	if (["corte", "impacto", "perfuracao"].includes(t)) return t;
	return "energia";
}

/** Tipos de dano do item (os das rolagens de dano). */
function tiposDeDano(item) {
	const tipos = new Set();
	for (const r of item?.system?.rolls ?? []) if (r.type === "dano") for (const p of r.parts ?? []) if (p?.[1] && typeof p[1] === "string" && !/^@|danoCritico/.test(p[1])) tipos.add(sem(p[1]));
	return [...tipos];
}

const modDoMultiplicador = (x) => (x >= 5 ? 4 : x === 4 ? 3 : x === 3 ? 2 : 0);

/** Linha da Tabela 4-4 para o local e a severidade. */
function linha(local, severidade) {
	const linhas = EC.tabela_4_4_acertos_criticos[local] ?? [];
	return linhas.find((l) => severidade >= (l.min ?? 0) && severidade <= (l.max ?? 99)) ?? linhas.at(-1);
}

function localDoD10(d) {
	const l = EC.tabela_4_3_localizacao.find((x) => d >= x.min && d <= x.max);
	return { local: l.local, texto: l.texto.replace(/[¹²]/g, "") };
}

/** Id de condição do sistema a partir do nome da tabela ("em_chamas" → "emChamas"…). */
function idDaCondicao(nome) {
	const alvo = sem(nome).replace(/[^a-z]/g, "");
	return CONFIG.statusEffects.find((s) => sem(s.id).replace(/[^a-z]/g, "") === alvo || sem(game.i18n.localize(s.name ?? "")).replace(/[^a-z]/g, "") === alvo)?.id ?? null;
}

/** "1 rodada", "1d6 rodadas", "até o fim do combate" → duração do efeito. */
async function duracao(texto) {
	const t = sem(texto);
	if (!t) return null;
	if (/fim do combate/.test(t)) return { expiry: "combatEnd" };
	const m = t.match(/(\d*d\d+|\d+)\s*rodada/);
	if (!m) return null;
	const n = /d/.test(m[1]) ? (await new Roll(m[1]).evaluate()).total : Number(m[1]);
	return { value: n, units: "rounds", expiry: "turnStart" };
}

/** Aplica uma condição (com duração opcional) no ator. */
async function aplicarCondicao(actor, nome, textoDuracao, origem, ignorarImunidade = false) {
	const id = idDaCondicao(nome);
	if (!id) return null;
	const efeito = (await ActiveEffect.implementation.fromStatusEffect(id)).toObject();
	const d = await duracao(textoDuracao);
	if (d) efeito.duration = { ...(efeito.duration ?? {}), ...d };
	efeito.name = `${efeito.name} (${origem})`;
	if (ignorarImunidade) foundry.utils.setProperty(efeito, "flags.tormenta20.ignoreImunity", true);
	await actor.createEmbeddedDocuments("ActiveEffect", [efeito]);
	return `${efeito.name}${d?.value ? `, ${d.value} rodada${d.value > 1 ? "s" : ""}` : ""}`;
}

/* -------------------------------------------- ferimentos (complicações da tabela) */

let indiceComplicacoes = null;
async function acharComplicacao(nome) {
	if (!indiceComplicacoes) {
		indiceComplicacoes = [];
		for (const pack of game.packs.filter((p) => p.documentName === "Item")) {
			const idx = await pack.getIndex({ fields: ["type", "system.tipo"] });
			for (const e of idx) if (e.type === "poder" && e.system?.tipo === "complicacao") indiceComplicacoes.push({ nome: sem(e.name), uuid: e.uuid });
		}
	}
	const e = indiceComplicacoes.find((x) => x.nome === sem(nome));
	return e ? (await fromUuid(e.uuid))?.toObject() : null;
}

const REMOCAO = {
	leve: "Ferimento superficial: some quando o personagem recuperar PV iguais ao dobro do nível.",
	grave: "Ferimento severo: só sai com cura mágica de PV iguais a quatro vezes o nível, ou cirurgia (Cura CD 30, 1 dia).",
	permanente: "Ferimento profundo: só as magias Desejo ou Intervenção Divina removem."
};

async function aplicarFerimento(actor, comp, local) {
	const dados = (await acharComplicacao(comp.nome)) ?? { name: comp.nome, type: "poder", img: "icons/svg/blood.svg", system: { tipo: "complicacao", description: { value: "" } } };
	delete dados._id;
	delete dados._stats;
	dados.name = `${comp.nome} (${comp.gravidade}, ${local})`;
	const nivel = Number(actor.system.attributes?.nivel?.value) || 1;
	foundry.utils.setProperty(dados, "system.description.value", `<p><strong>${REMOCAO[comp.gravidade] ?? ""}</strong></p>${dados.system?.description?.value ?? ""}<p><em>Efeito crítico (Heróis de Arton p. 299).</em></p>`);
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.ferimentoCritico`, { gravidade: comp.gravidade, local, cura: comp.gravidade === "leve" ? 2 * nivel : null, curado: 0 });
	await actor.createEmbeddedDocuments("Item", [dados]);
	return dados.name;
}

/* -------------------------------------------- aplicar um resultado num alvo */

async function aplicarResultado(actor, celula, local, origem) {
	const feitos = [];
	if (celula.morto) {
		await actor.toggleStatusEffect("morto", { active: true });
		for (const c of game.combat?.combatants ?? []) if (c.actor === actor && !c.isDefeated) await c.update({ defeated: true });
		feitos.push("morto");
	}
	const duracaoGeral = celula.duracao && !/:/.test(celula.duracao) ? celula.duracao : null;
	for (const c of celula.condicoes ?? []) {
		const nome = typeof c === "string" ? c : c.nome;
		const propria = typeof c === "string" ? (String(celula.duracao ?? "").startsWith(`${nome}:`) ? celula.duracao.split(":")[1] : duracaoGeral) : c.duracao;
		const feito = await aplicarCondicao(actor, nome, propria, origem);
		if (feito) feitos.push(feito);
	}
	if (celula.complicacao) feitos.push(await aplicarFerimento(actor, celula.complicacao, local));
	return feitos;
}

/** Executa no cliente de quem pode mexer no ator (dono ou mestre); senão pede ao mestre. */
async function executar(tipo, dados, fn) {
	const actor = await fromUuid(dados.alvo);
	if (!actor) return;
	if (actor.isOwner) return fn(actor);
	pedirAoMestre(tipo, dados);
	ui.notifications.info("Pedido enviado ao mestre.");
}

/* -------------------------------------------- cartões */

function botoesDeAlvo(alvos, extra) {
	if (!alvos.length) return `<p class="t20c-mudo">Sem alvo marcado: aplique na mão ou marque o alvo e use o botão de novo.</p><button type="button" ${extra} data-alvo="" style="width:auto"><i class="fa-solid fa-crosshairs"></i> Aplicar nos alvos marcados agora</button>`;
	return alvos.map((a) => `<button type="button" ${extra} data-alvo="${a.uuid}" style="width:auto"><i class="fa-solid fa-crosshairs"></i> Aplicar em ${esc(a.nome)}</button>`).join(" ");
}

/** Rola localização e severidade e posta o resultado. */
async function rolarCritico(dados) {
	const sev = await new Roll(`1d10 + ${modDoMultiplicador(Number(dados.mult) || 2)}`).evaluate();
	let local = dados.mirado;
	let textoLocal;
	let rolagens = [sev];
	if (local) textoLocal = LOCAIS[local];
	else {
		const loc = await new Roll("1d10").evaluate();
		rolagens = [loc, sev];
		const l = localDoD10(loc.total);
		local = l.local;
		textoLocal = l.texto;
	}
	// Críticos psíquicos sempre são na cabeça.
	if (dados.coluna === "energia" && dados.tipos?.includes("psiquico")) {
		local = "cabeca";
		textoLocal = "Cabeça (psíquico)";
	}
	const l = linha(local, sev.total);
	const celula = l?.[dados.coluna] ?? {};
	const conteudo = `<div class="t20c-cartao-critico"><h3>Efeito crítico</h3>
		<p><strong>${esc(textoLocal)}</strong>, severidade ${sev.total} (${esc(l?.severidade ?? "")}), ${esc(COLUNAS[dados.coluna])}:</p>
		<p class="t20c-efeito">${esc(celula.texto ?? "—")}</p>
		${celula.especial ? `<p class="t20c-mudo">${esc(celula.especial)}</p>` : ""}
		${botoesDeAlvo(dados.alvos ?? [], `data-t20c-aplicar-critico data-local="${local}" data-sev="${sev.total}" data-coluna="${dados.coluna}" data-texto-local="${esc(textoLocal)}"`)}
		<p><small>Tabelas 4-3 e 4-4, Heróis de Arton p. 298–299.</small></p></div>`;
	await ChatMessage.create({ speaker: dados.speaker, content: conteudo, rolls: rolagens, flags: { [MODULE_ID]: { resultadoCritico: true } } });
}

/** Ataque mirado sem crítico (ou crítico sem a tabela): efeito da parte mirada pela severidade fixa. */
function cartaoMirado(dados, critico) {
	const sev = critico ? 4 : 1;
	const l = linha(dados.mirado, sev);
	const celula = l?.[dados.coluna] ?? {};
	return `<div class="t20c-cartao-critico"><h3>Ataque mirado: ${esc(LOCAIS[dados.mirado])}</h3>
		<p>Se o ataque acertou e causou dano (${critico ? "crítico: severidade 4 a 6" : "severidade 1 a 3"}, ${esc(COLUNAS[dados.coluna])}):</p>
		<p class="t20c-efeito">${esc(celula.texto ?? "—")}</p>
		${celula.especial ? `<p class="t20c-mudo">${esc(celula.especial)}</p>` : ""}
		${botoesDeAlvo(dados.alvos ?? [], `data-t20c-aplicar-critico data-local="${dados.mirado}" data-sev="${sev}" data-coluna="${dados.coluna}" data-texto-local="${esc(LOCAIS[dados.mirado])}"`)}
		<p><small>Ataques Mirados, Heróis de Arton p. 297.</small></p></div>`;
}

async function rolarFalha(dados, vezes = 1) {
	const resultados = [];
	const rolagens = [];
	let pendentes = vezes;
	let guarda = 0;
	while (pendentes > 0 && guarda++ < 6) {
		pendentes--;
		const r = await new Roll("1d100").evaluate();
		rolagens.push(r);
		const e = FC.tabela_4_6.find((x) => Number(x.d100) === r.total) ?? FC.tabela_4_6[r.total - 1];
		if (/rolar 2x/i.test(e?.especial ?? "")) pendentes += 2;
		resultados.push({ d: r.total, e });
	}
	const blocos = resultados.map(({ d, e }, i) => {
		const conds = (e?.condicoes ?? []).filter((c) => idDaCondicao(typeof c === "string" ? c : c.nome));
		const botao = conds.length ? `<button type="button" data-t20c-aplicar-falha data-alvo="${dados.ator}" data-d="${d}" style="width:auto"><i class="fa-solid fa-person-falling"></i> Aplicar em ${esc(dados.nomeAtor)}</button>` : "";
		return `<p><strong>${d}.</strong> ${esc(e?.texto ?? "")}${e?.requer ? ` <small class="t20c-mudo">(precisa de ${esc(e.requer)}: se não fizer sentido, a falha não tem efeito extra)</small>` : ""}</p>${botao}`;
	});
	await ChatMessage.create({ speaker: dados.speaker, content: `<div class="t20c-cartao-critico"><h3>Falha crítica</h3>${blocos.join("")}<p><small>Tabela 4-6, Heróis de Arton p. 302–304. O ataque erra; o mestre adapta a descrição à cena.</small></p></div>`, rolls: rolagens });
}

/* -------------------------------------------- RD combinada */

const MATERIAIS_RD = new Set(["Adamante", "Gelo Eterno"]);

/** Sem RD Combinada: a RD de material do escudo não soma com a da armadura (fica a maior). */
function rdIgnorada(change) {
	const ef = change?.effect;
	const item = ef?.parent;
	if (opcional("rdCombinada") || !MATERIAIS_RD.has(ef?.name) || item?.documentName !== "Item" || item.type !== "equipamento") return false;
	if (!/system\.tracos\.resistencias\.\w+\.bonus/.test(change.key)) return false;
	const actor = item.parent;
	if (!actor) return false;
	const valor = Number(change.value) || 0;
	const souEscudo = item.system?.tipo === "escudo";
	for (const outro of actor.items) {
		if (outro === item || outro.type !== "equipamento" || !(outro.system?.equipado === true || Number(outro.system?.equipado) > 0)) continue;
		if ((outro.system?.tipo === "escudo") === souEscudo) continue;
		for (const e of outro.effects) {
			if (e.disabled || !MATERIAIS_RD.has(e.name)) continue;
			const ch = (e.system?.changes ?? []).find((c) => c.key === change.key);
			if (!ch) continue;
			const v = Number(ch.value) || 0;
			// Fica a maior; no empate, vale a da armadura.
			if (v > valor || (v === valor && souEscudo)) return true;
		}
	}
	return false;
}

/* -------------------------------------------- registro */

function ataqueDoItem(item) {
	const rolled = item?.system?.rolled ?? {};
	return rolled.Ataque ?? Object.values(rolled).find((r) => r && r._critical !== undefined && r.options?.type !== "damage");
}

/** Cada cartão rola uma vez (o mestre pode rolar de novo). */
const rolados = new Set();
function jaRolado(message, tipo) {
	const chave = `${message.id}:${tipo}`;
	if ((rolados.has(chave) || message.getFlag(MODULE_ID, `rolado.${tipo}`)) && !game.user.isGM) {
		ui.notifications.info("Já foi rolado.");
		return true;
	}
	rolados.add(chave);
	if (message.isOwner) message.setFlag(MODULE_ID, `rolado.${tipo}`, true).catch(() => {});
	return false;
}

const temIdade = (actor, id) => actor?.items?.some((i) => i.getFlag?.(MODULE_ID, "complicacaoDeIdade") === id);

export default {
	init() {
		// Mais Armas Ágeis (p. 304) no fork do sistema, que decide o atributo da arma sozinho (rules/arma.mjs).
		Hooks.on("tormenta20.dadosDaArma", (item, dados) => {
			if (!dados.agil && agilPelaRegraOpcional(item)) dados.agil = true;
		});
		// Opções de mira no diálogo do ataque.
		wrap("CONFIG.Item.documentClass.prototype._allApplicableOnUseEffects", function (wrapped, ...args) {
			const lista = wrapped(...args);
			try {
				if (opcional("ataquesMirados") && this.type === "arma" && this.actor) {
					for (const m of Object.values(MIRAS)) {
						lista.push(new CONFIG.ActiveEffect.documentClass({
							_id: m.id, name: m.nome, img: "icons/svg/target.svg", type: "base",
							description: "<p>Ataque mirado (Heróis de Arton p. 297): se acertar e causar dano, impõe o efeito crítico mais leve da parte mirada.</p>",
							system: { onuse: true, changes: [{ key: "ataque", type: "add", value: String(m.penalidade), phase: "initial", priority: null }], abilityUse: { description: "", automatic: false, aumenta: false, custo: null, names: [], types: ["self"] } }
						}, { parent: this }));
					}
				}
			} catch (error) {
				warn("Falha ao montar as opções de ataque mirado.", error);
			}
			return lista;
		});
		// "Mirar em uma parte específica do corpo" (HdA p. 297): uma mira por ataque. Marcar uma desmarca as outras.
		// Antes dava para marcar perna e tronco juntas: as penalidades somavam (–10) e só a perna valia no cartão.
		Hooks.on("renderAbilityUseDialog", (app, html) => {
			const raiz = html instanceof HTMLElement ? html : html?.[0];
			const caixas = Object.values(MIRAS)
				.map((m) => raiz?.querySelector(`input[name="aprs.${m.id}.aplica"]`))
				.filter(Boolean);
			for (const caixa of caixas) {
				caixa.addEventListener("change", () => {
					if (!caixa.checked) return;
					for (const outra of caixas) {
						if (outra === caixa || !outra.checked) continue;
						outra.checked = false;
						outra.dispatchEvent(new Event("change", { bubbles: true }));
					}
				});
			}
		});
		wrap("tormenta20.applications.AbilityUseDialog.create", async function (wrapped, item, ...args) {
			const resultado = await wrapped(item, ...args);
			if (resultado && item?.type === "arma") {
				const marcada = (id) => {
					const v = resultado?.aprs?.[id]?.aplica ?? resultado?.[`aprs.${id}.aplica`];
					return v === true || Number(v) > 0;
				};
				item._t20cMirado = Object.entries(MIRAS).find(([, m]) => marcada(m.id))?.[0] ?? null;
			}
			return resultado;
		});

		// Depois do cartão do ataque: crítico, falha crítica, mira, Velha Ferida.
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			const resultado = await wrapped(config, ...args);
			try {
				if (!Array.isArray(config.options?.effects) || !this.actor) return resultado;
				const ataque = ataqueDoItem(this);
				const mirado = this._t20cMirado ?? null;
				this._t20cMirado = null;
				if (!ataque) return resultado;
				const alvos = [...game.user.targets].map((t) => t.actor).filter(Boolean);
				const tipos = tiposDeDano(this);
				const dados = {
					speaker: ChatMessage.getSpeaker({ actor: this.actor }),
					ator: this.actor.uuid,
					nomeAtor: this.actor.name,
					alvos: alvos.map((a) => ({ uuid: a.uuid, nome: a.name })),
					tipos,
					coluna: coluna(tipos[0] ?? "impacto"),
					mult: Number(this.system?.criticoX) || 2,
					mirado
				};
				const blocos = [];
				const escolherTipo = tipos.length > 1 ? `<label>Tipo de dano: <select data-t20c-coluna>${[...new Set(tipos.map(coluna))].map((c) => `<option value="${c}">${COLUNAS[c]}</option>`).join("")}</select></label>` : "";
				if (ataque._critical && opcional("criticos")) blocos.push(`<h3>Acerto crítico!</h3>${escolherTipo}<button type="button" data-t20c-rolar-critico style="width:auto"><i class="fa-solid fa-dice-d20"></i> Rolar o efeito crítico${mirado ? ` (${LOCAIS[mirado]})` : ""}</button>`);
				else if (mirado && opcional("ataquesMirados")) blocos.push(cartaoMirado(dados, Boolean(ataque._critical)));
				if (ataque._fumble && opcional("falhasCriticas")) {
					const primeiro = !opcional("falhasPrimeiroAtaque") || !game.combat?.started || (this.actor.getFlag(MODULE_ID, "ultimaFalha") !== `${game.combat.id}:${game.combat.round}`);
					if (primeiro) blocos.push(`<h3>Falha crítica!</h3><p>1 natural: o ataque erra.</p><button type="button" data-t20c-rolar-falha style="width:auto"><i class="fa-solid fa-dice"></i> Rolar na tabela de falhas (1d100)</button>`);
				}
				if (game.combat?.started && opcional("falhasPrimeiroAtaque") && this.actor.isOwner) await this.actor.setFlag(MODULE_ID, "ultimaFalha", `${game.combat.id}:${game.combat.round}`);
				// Velha Ferida: crítico sofrido deixa fraco (mesmo imune).
				if (ataque._critical && opcional("idades")) {
					for (const alvo of alvos.filter((a) => temIdade(a, "velha ferida"))) {
						blocos.push(`<p><strong>${esc(alvo.name)}</strong> (Velha Ferida): o multiplicador deste crítico aumenta em +1 e fica fraco.</p>`);
						await executar("t20cCondicao", { alvo: alvo.uuid, nome: "fraco", origem: "Velha Ferida", imune: true }, (a) => aplicarCondicao(a, "fraco", null, "Velha Ferida", true));
					}
				}
				if (blocos.length) await ChatMessage.create({ speaker: dados.speaker, content: `<div class="t20c-cartao-critico">${blocos.join("")}</div>`, flags: { [MODULE_ID]: { combateAvancado: dados } } });
			} catch (error) {
				warn("Falha no cartão de combate avançado.", error);
			}
			return resultado;
		});

		// RD Combinada; Cobertura Leve e Efeitos (+5 em Reflexos junto com o +5 na Defesa).
		wrap("CONFIG.ActiveEffect.documentClass.applyChange", function (wrapped, targetDoc, change, ...args) {
			try {
				if (targetDoc?.documentName === "Actor" && rdIgnorada(change)) return undefined;
				if (targetDoc?.documentName === "Actor" && opcional("coberturaLeve") && change?.key === "system.attributes.defesa.bonus" && change.effect?.statuses?.has?.("coberturaLeve")) {
					wrapped(targetDoc, { ...change, key: "system.pericias.refl.bonus" }, ...args);
				}
			} catch (error) {
				warn("Falha na RD combinada ou na cobertura.", error);
			}
			return wrapped(targetDoc, change, ...args);
		});

		// Botões dos cartões.
		Hooks.on("renderChatMessageHTML", (message, html) => {
			const dados = message.getFlag(MODULE_ID, "combateAvancado");
			const raiz = html instanceof HTMLElement ? html : html?.[0];
			if (!raiz) return;
			raiz.querySelector("[data-t20c-rolar-critico]")?.addEventListener("click", (ev) => {
				ev.preventDefault();
				const col = raiz.querySelector("[data-t20c-coluna]")?.value;
				if (jaRolado(message, "critico")) return;
				travado(`critico:${message.id}`, () => rolarCritico({ ...dados, coluna: col ?? dados.coluna })).catch((error) => warn("Falha ao rolar o efeito crítico.", error));
			});
			raiz.querySelector("[data-t20c-rolar-falha]")?.addEventListener("click", (ev) => {
				ev.preventDefault();
				if (jaRolado(message, "falha")) return;
				travado(`falha:${message.id}`, () => rolarFalha(dados)).catch((error) => warn("Falha ao rolar a falha crítica.", error));
			});
			raiz.querySelectorAll("[data-t20c-aplicar-critico]").forEach((b) => b.addEventListener("click", async (ev) => {
				ev.preventDefault();
				const { local, sev, coluna: col, textoLocal } = b.dataset;
				const uuids = b.dataset.alvo ? [b.dataset.alvo] : [...game.user.targets].map((t) => t.actor?.uuid).filter(Boolean);
				if (!uuids.length) return ui.notifications.warn("Marque o alvo primeiro.");
				for (const uuid of uuids) {
					const pedido = { alvo: uuid, local, sev: Number(sev), coluna: col, textoLocal };
					await executar("t20cEfeitoCritico", pedido, (a) => aplicarCritico(a, pedido));
				}
			}));
			raiz.querySelectorAll("[data-t20c-aplicar-falha]").forEach((b) => b.addEventListener("click", async (ev) => {
				ev.preventDefault();
				const pedido = { alvo: b.dataset.alvo, d: Number(b.dataset.d) };
				await executar("t20cEfeitoFalha", pedido, (a) => aplicarFalha(a, pedido));
			}));
		});
		aoPedido("t20cEfeitoCritico", async (d) => aplicarCritico(await fromUuid(d.alvo), d));
		aoPedido("t20cEfeitoFalha", async (d) => aplicarFalha(await fromUuid(d.alvo), d));
		aoPedido("t20cCondicao", async (d) => aplicarCondicao(await fromUuid(d.alvo), d.nome, null, d.origem, d.imune));

		// Ferimento leve some ao recuperar PV iguais ao dobro do nível.
		Hooks.on("preUpdateActor", (actor, changes, options) => {
			if (foundry.utils.hasProperty(changes, "system.attributes.pv.value")) options.t20cPvAntesCritico = Number(actor.system.attributes?.pv?.value);
		});
		Hooks.on("updateActor", (actor, changes, options, userId) => {
			if (userId !== game.userId || !Number.isFinite(options.t20cPvAntesCritico)) return;
			const ganho = Number(actor.system.attributes?.pv?.value) - options.t20cPvAntesCritico;
			if (ganho <= 0) return;
			const leves = actor.items.filter((i) => i.getFlag(MODULE_ID, "ferimentoCritico")?.gravidade === "leve");
			if (!leves.length) return;
			(async () => {
				const sair = [];
				const atualizar = [];
				for (const i of leves) {
					const f = i.getFlag(MODULE_ID, "ferimentoCritico");
					const curado = (Number(f.curado) || 0) + ganho;
					if (curado >= (Number(f.cura) || 0)) sair.push(i.id);
					else atualizar.push({ _id: i.id, [`flags.${MODULE_ID}.ferimentoCritico.curado`]: curado });
				}
				if (atualizar.length) await actor.updateEmbeddedDocuments("Item", atualizar);
				if (sair.length) {
					const nomes = sair.map((id) => actor.items.get(id)?.name).join(", ");
					await actor.deleteEmbeddedDocuments("Item", sair);
					await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${esc(actor.name)}</strong> se recuperou de: ${esc(nomes)}.</p>` });
				}
			})().catch((error) => warn("Falha ao curar ferimento leve.", error));
		});
	}
};

async function aplicarCritico(actor, { local, sev, coluna: col, textoLocal }) {
	if (!actor) return;
	const celula = linha(local, sev)?.[col];
	if (!celula) return;
	const feitos = await aplicarResultado(actor, celula, textoLocal ?? LOCAIS[local], `crítico: ${textoLocal ?? LOCAIS[local]}`);
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${esc(actor.name)}</strong> sofre o efeito crítico (${esc(celula.texto)})${feitos.length ? `: ${esc(feitos.join(", "))}` : ". Nada para aplicar na ficha: resolva na mesa."}</p>` });
}

async function aplicarFalha(actor, { d }) {
	if (!actor) return;
	const e = FC.tabela_4_6.find((x) => Number(x.d100) === d);
	if (!e) return;
	const feitos = [];
	for (const c of e.condicoes ?? []) {
		const feito = await aplicarCondicao(actor, typeof c === "string" ? c : c.nome, typeof c === "string" ? null : c.duracao, "falha crítica");
		if (feito) feitos.push(feito);
	}
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${esc(actor.name)}</strong> (falha crítica): ${esc(feitos.join(", ") || "nada para aplicar na ficha")}.</p>` });
}

