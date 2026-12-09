import { MODULE_ID } from "../constants.mjs";
import { warn, wrap } from "../util.mjs";
import { proficiencias, proficienteNaArma } from "./proficiencia.mjs";

/**
 * Poderes que criam um item na mão e o sistema não criava nada:
 * - Conjurar Arma (poder concedido, JdA): "Você pode gastar 1 PM para invocar uma arma corpo a corpo ou de arremesso com
 *   a qual seja proficiente. A arma surge em sua mão, fornece +1 em testes de ataque e rolagens de dano, é considerada
 *   mágica e dura pela cena. Você não pode criar armas de disparo, mas pode criar 20 munições." O cartão só oferecia +1 em
 *   todos os ataques corpo a corpo ou à distância.
 * - Moldar Sombra (Sombra de Tenebra, Distinções): ação de movimento e 2 PM para criar uma arma corpo a corpo ou de
 *   arremesso com a qual seja proficiente, ou uma ferramenta. Dura até o fim da cena (ou até passar 1 rodada sem ser
 *   empunhado: isso o mestre controla). A arma causa dano de trevas; a ferramenta dá +1 nos testes da perícia dela, +1
 *   para cada dois outros poderes da distinção. O poder não tinha efeito nenhum.
 * - Arsenal de Allihanna (magia, Deuses de Arton): invoca uma arma à escolha, de madeira mágica, com +1 em ataque e dano
 *   (bônus de encanto, +1 por aprimoramento de PM) que dura a cena; não cria armas complexas (bestas, armas de fogo). O
 *   sistema só oferecia o bônus no ataque de uma arma que já estivesse na ficha.
 * Correção: depois de usar o poder, uma janela pede a arma (só as que o personagem sabe usar), as munições ou a
 * ferramenta. O item vai para a ficha (a arma, empunhada) e some no fim da cena (botão "Encerrar Cena" do sistema) ou se
 * o efeito for apagado.
 */
const PACOTE = "tormenta20.equipamentos";
const PROPOSITOS = new Set(["corpo-a-corpo", "arremesso", "corpo-a-corpo-arremesso"]);
// O compêndio guarda como arma o ataque desarmado e o cajado arcano (um esotérico): nenhum dos dois se conjura.
const FORA_DA_LISTA = /^(escudo|ataque desarmado$|cajado arcano$)/i;
const CATEGORIAS = { simples: "Simples", marcial: "Marciais", exotica: "Exóticas", fogo: "De fogo" };
const escapar = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Como cada poder cria o item. */
const PODERES = {
	"conjurar arma": {
		bonus: 1,
		magica: true,
		municoes: true,
		ferramentas: false,
		tipoDano: null,
		nome: (doc, arma) => `${doc.name} ${arma ? "conjurada" : "conjuradas"}`,
		texto: "invoca uma arma corpo a corpo ou de arremesso com a qual seja proficiente (+1 em ataque e dano, mágica, dura pela cena), ou 20 munições.",
		detalhe: (tipo) => (tipo === "arma" ? "+1 em ataque e dano, mágica" : "+1 nos ataques à distância")
	},
	"moldar sombra": {
		bonus: 0,
		magica: false,
		municoes: false,
		ferramentas: true,
		tipoDano: "trevas",
		nome: (doc) => `${doc.name} de sombra`,
		texto: "molda nas trevas uma arma corpo a corpo ou de arremesso com a qual seja proficiente (causa dano de trevas), ou uma ferramenta (+1 nos testes da perícia, +1 para cada dois outros poderes da distinção). Some no fim da cena ou se passar 1 rodada sem ser empunhado.",
		detalhe: (tipo) => (tipo === "arma" ? "dano de trevas" : "ferramenta")
	},
	"arsenal de allihanna": {
		// O aprimoramento "aumenta o bônus em +1" pode ser escolhido várias vezes; "espinhos" soma 1d6 no dano.
		bonus: (usos) => 1 + vezes(usos, /aumenta o b[oô]nus/i),
		danoExtra: (usos) => (vezes(usos, /espinhos/i) ? "1d6" : null),
		magica: true,
		municoes: false,
		ferramentas: false,
		tipoDano: null,
		qualquerArma: true,
		foraDaLista: /besta|arcabuz|pistola|mosquete|bacamarte|canh[aã]o/i,
		nome: (doc) => `${doc.name} de madeira`,
		texto: "invoca uma arma de madeira mágica (+1 em ataque e dano, bônus de encanto; conta como arma primitiva). Armas complexas, como bestas e armas de fogo, não. Dura a cena.",
		detalhe: (tipo, bonus) => `+${bonus} em ataque e dano, mágica`
	}
};
/** Quantas vezes a opção de uso cuja descrição bate com `re` foi escolhida na janela. */
const vezes = (usos, re) => (usos ?? []).filter((u) => re.test(String(u?.description ?? ""))).reduce((n, u) => n + (Number(u.qty) || 1), 0);
const poderQueConjura = (item) => (["poder", "magia"].includes(item?.type) ? PODERES[slug(item.name)] ?? null : null);

/** Perícia de cada ferramenta do compêndio (pelo rótulo da perícia na ficha). */
const PERICIA_DA_FERRAMENTA = [
	[/disfarces/i, "enganacao"],
	[/gazua/i, "ladinagem"],
	[/instrumento|alaude|flauta|tambor/i, "atuacao"],
	[/medicamentos/i, "cura"],
	[/viagem/i, "sobrevivencia"],
	[/livros/i, "conhecimento"],
	[/luneta/i, "percepcao"],
	[/sela/i, "cavalgar"],
	[/oficio/i, "oficio"]
];
function periciaDaFerramenta(actor, nome) {
	const alvo = PERICIA_DA_FERRAMENTA.find(([re]) => re.test(slug(nome)))?.[1];
	if (!alvo) return null;
	for (const [chave, p] of Object.entries(actor.system?.pericias ?? {})) {
		const rotulo = slug(p?.label ?? CONFIG.T20?.pericias?.[chave]?.label ?? CONFIG.T20?.pericias?.[chave] ?? "");
		if (rotulo === alvo || rotulo.startsWith(alvo)) return { chave, rotulo: p?.label ?? chave };
	}
	return null;
}

/** Armas, munições e ferramentas que o personagem pode criar com o poder. */
async function opcoes(actor, cfg) {
	const pack = game.packs.get(PACOTE);
	if (!pack) return { armas: [], municoes: [], ferramentas: [] };
	const indice = await pack.getIndex({ fields: ["type", "system.tipo", "system.proposito", "system.proficiencia", "system.rolls", "system.empunhadura"] });
	const prof = proficiencias(actor);
	const uuid = (e) => e.uuid ?? `Compendium.${PACOTE}.Item.${e._id}`;
	const armas = indice
		.filter((e) => e.type === "arma" && !FORA_DA_LISTA.test(e.name.trim()) && !cfg.foraDaLista?.test(e.name))
		.filter((e) => (cfg.qualquerArma ? e.system?.proficiencia !== "fogo" : PROPOSITOS.has(e.system?.proposito) && proficienteNaArma(actor, { ...e, system: { ...e.system, equipado: 1 } }, prof)))
		.map((e) => ({ nome: e.name, uuid: uuid(e), categoria: e.system?.proficiencia || "simples" }))
		.sort((a, b) => a.nome.localeCompare(b.nome));
	const lista = (filtro) => indice.filter(filtro).map((e) => ({ nome: e.name, uuid: uuid(e) })).sort((a, b) => a.nome.localeCompare(b.nome));
	const municoes = cfg.municoes ? lista((e) => e.type === "consumivel" && e.system?.tipo === "ammo") : [];
	const ferramentas = cfg.ferramentas ? lista((e) => e.type === "equipamento" && e.system?.tipo === "ferramenta") : [];
	return { armas, municoes, ferramentas };
}

async function perguntar(actor, poder, cfg) {
	const { armas, municoes, ferramentas } = await opcoes(actor, cfg);
	if (!armas.length && !municoes.length && !ferramentas.length) {
		ui.notifications.warn(`${poder.name}: o compêndio de equipamentos do sistema não está disponível.`);
		return null;
	}
	const grupos = Object.entries(CATEGORIAS)
		.map(([k, rotulo]) => {
			const l = armas.filter((a) => a.categoria === k);
			return l.length ? `<optgroup label="${rotulo}">${l.map((a) => `<option value="${escapar(a.uuid)}">${escapar(a.nome)}</option>`).join("")}</optgroup>` : "";
		})
		.join("");
	const opcoesDe = (l) => l.map((m) => `<option value="${escapar(m.uuid)}">${escapar(m.nome)}</option>`).join("");
	const linha = (tipo, rotulo, select, marcado) => `<div class="form-group"><label><input type="radio" name="tipo" value="${tipo}"${marcado ? " checked" : ""}> ${rotulo}</label><select name="${tipo}">${select}</select></div>`;
	const content = `<p>${escapar(actor.name)} ${cfg.texto}</p>
		${armas.length ? linha("arma", "Arma", grupos, true) : ""}
		${municoes.length ? linha("municao", "20 munições", opcoesDe(municoes), !armas.length) : ""}
		${ferramentas.length ? linha("ferramenta", "Ferramenta", opcoesDe(ferramentas), !armas.length) : ""}`;
	return foundry.applications.api.DialogV2.wait({
		window: { title: poder.name, icon: "fa-solid fa-khanda" },
		content,
		buttons: [
			{
				action: "ok",
				label: "Criar",
				icon: "fa-solid fa-wand-sparkles",
				default: true,
				callback: (event, botao) => {
					const f = botao.form;
					const tipo = f.querySelector("input[name=tipo]:checked")?.value ?? "arma";
					return { tipo, uuid: f.elements[tipo]?.value };
				}
			},
			{ action: "nao", label: "Cancelar", icon: "fa-solid fa-xmark" }
		],
		rejectClose: false
	});
}

/** Soma o bônus no ataque e no dano da arma (dados do item). */
function somarBonus(dados, bonus) {
	for (const rolagem of dados.system?.rolls ?? []) {
		rolagem.parts ??= [];
		if (rolagem.type === "ataque") {
			if (rolagem.parts[2]) rolagem.parts[2][0] = String((Number(rolagem.parts[2][0]) || 0) + bonus);
			else rolagem.parts.push([String(bonus), "", ""]);
		} else if (rolagem.type === "dano") rolagem.parts.push([String(bonus), "", ""]);
	}
}

/** Troca o tipo do dano da arma ("causam dano de trevas em vez do seu tipo normal"). */
function trocarTipoDeDano(dados, tipo) {
	for (const rolagem of dados.system?.rolls ?? []) {
		if (rolagem.type !== "dano") continue;
		for (const parte of rolagem.parts ?? []) if (Array.isArray(parte) && parte[1]) parte[1] = tipo;
	}
}

/** Empunha a arma como a ficha faz: sem espaços de equipamento, 1 (uma mão) ou 2 (duas mãos); com espaços, na mão principal
 * (ou nas duas), soltando o que estiver nela. */
async function empunhar(actor, arma) {
	const duasMaos = arma.system?.empunhadura === "duas";
	if (!game.settings.get("tormenta20", "equipmentSlots")) return arma.update({ "system.equipado": duasMaos ? 2 : 1 });
	const slot = duasMaos ? 12.1 : 1.1;
	const ocupados = duasMaos ? [1.1, 2.1, 12.1] : [1.1, 12.1];
	const soltar = actor.items.filter((i) => i.id !== arma.id && ocupados.includes(i.system?.equipado2?.slot)).map((i) => ({ _id: i.id, "system.equipado2.slot": 0, "system.equipado": i.type === "arma" ? 0 : false }));
	await actor.updateEmbeddedDocuments("Item", [...soltar, { _id: arma.id, "system.equipado2.slot": slot, "system.equipado": duasMaos ? 2 : 1 }]);
}

async function criar(actor, poder, escolha, cfg, usos = []) {
	const doc = escolha?.uuid ? await fromUuid(escolha.uuid) : null;
	if (!doc) return;
	const dados = game.items.fromCompendium(doc);
	const tipo = escolha.tipo;
	dados.name = cfg.nome(doc, tipo === "arma");
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.temporaria`, true);
	// "Conjurada" faz a arma contar como mágica (dano-magico.mjs).
	if (cfg.magica) foundry.utils.setProperty(dados, `flags.${MODULE_ID}.conjurada`, true);
	const bonus = typeof cfg.bonus === "function" ? cfg.bonus(usos) : cfg.bonus;
	if (tipo === "arma") {
		if (bonus) somarBonus(dados, bonus);
		if (cfg.tipoDano) trocarTipoDeDano(dados, cfg.tipoDano);
		const danoExtra = cfg.danoExtra?.(usos);
		if (danoExtra) for (const r of dados.system?.rolls ?? []) if (r.type === "dano") r.parts.push([danoExtra, "", ""]);
	} else if (tipo === "municao") dados.system.qtd = 20;
	const [criado] = await actor.createEmbeddedDocuments("Item", [dados]);
	if (!criado) return;
	// "Surge em sua mão": o sistema tira o equipado ao criar item na ficha, então empunha depois.
	if (tipo === "arma") await empunhar(actor, criado).catch((error) => warn("Falha ao empunhar a arma criada.", error));
	// O efeito marca a duração (cena) e leva o item junto quando termina.
	let changes = [];
	let extra = null;
	if (tipo === "municao") changes = ["ataque", "dano"].map((k) => ({ key: `system.modificadores.${k}.ad`, type: "add", value: "1", phase: "initial", priority: null }));
	if (tipo === "ferramenta") {
		const outros = actor.items.filter((i) => i.type === "poder" && i.id !== poder.id && i.system?.subtipo && i.system.subtipo === poder.system?.subtipo).length;
		const bonus = 1 + Math.floor(outros / 2);
		const pericia = periciaDaFerramenta(actor, doc.name);
		if (pericia) changes = [{ key: `system.pericias.${pericia.chave}.bonus`, type: "add", value: String(bonus), phase: "initial", priority: null }];
		extra = pericia ? `+${bonus} em ${pericia.rotulo}` : `+${bonus} nos testes da perícia da ferramenta (aplique à mão)`;
	}
	await actor.createEmbeddedDocuments("ActiveEffect", [
		{
			name: `${poder.name}: ${criado.name}`,
			img: poder?.img ?? doc.img,
			type: "base",
			transfer: false,
			duration: { value: null, units: "seconds", expiry: "sceneEnd" },
			system: { changes },
			flags: { [MODULE_ID]: { armaConjurada: criado.id } }
		}
	]);
	const detalhe = extra ?? cfg.detalhe(tipo, bonus);
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${escapar(actor.name)}</strong> cria ${escapar(criado.name)} (${escapar(detalhe)}, até o fim da cena).</p>` });
}

export default {
	id: "conjurarArma",
	name: "Conjurar Arma, Moldar Sombra e Arsenal de Allihanna criam o item",
	hint: "Conjurar Arma, Moldar Sombra e Arsenal de Allihanna abrem uma janela para escolher a arma (no Conjurar Arma e no Moldar Sombra, só as que o personagem sabe usar), as munições ou a ferramenta. O item vai para a ficha (a arma, empunhada) com o bônus do poder e some no fim da cena.",
	init() {
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			// Só no uso de verdade (Item#roll monta options.effects); "Mostrar no chat" não cria nada.
			const cfg = this.actor && Array.isArray(config.options?.effects) ? poderQueConjura(this) : null;
			const usos = config.options?.onUseEffects ?? [];
			// Os botões do Conjurar Arma davam +1 em todos os ataques corpo a corpo ou à distância: a janela faz o certo.
			if (cfg) config.options.effects = [];
			const resultado = await wrapped(config, ...args);
			if (cfg) {
				try {
					const escolha = await perguntar(this.actor, this, cfg);
					if (escolha?.tipo) await criar(this.actor, this, escolha, cfg, usos);
				} catch (error) {
					warn(`Falha ao criar o item de ${this.name}.`, error);
				}
			}
			return resultado;
		});
		// Fim da cena (ou efeito apagado): o item some. E o item apagado à mão leva o efeito junto.
		Hooks.on("deleteActiveEffect", (efeito, options, userId) => {
			const id = efeito.getFlag?.(MODULE_ID, "armaConjurada");
			const actor = efeito.parent;
			if (!id || userId !== game.userId || actor?.documentName !== "Actor") return;
			if (actor.items.has(id)) actor.deleteEmbeddedDocuments("Item", [id]).catch((error) => warn("Falha ao tirar o item criado.", error));
		});
		Hooks.on("deleteItem", (item, options, userId) => {
			const actor = item.parent;
			const temporario = item.getFlag?.(MODULE_ID, "temporaria") || item.getFlag?.(MODULE_ID, "conjurada");
			if (userId !== game.userId || !temporario || actor?.documentName !== "Actor") return;
			const ids = actor.effects.filter((e) => e.getFlag(MODULE_ID, "armaConjurada") === item.id).map((e) => e.id);
			if (ids.length) actor.deleteEmbeddedDocuments("ActiveEffect", ids).catch(() => {});
		});
	}
};
