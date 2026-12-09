import { MODULE_ID } from "../constants.mjs";
import { executaAqui } from "../fixes/poderes-automaticos.mjs";
import { warn, wrap } from "../util.mjs";
import { opcional } from "./config.mjs";
import { HDA } from "./dados-hda.mjs";

/**
 * Idades Variadas (Heróis de Arton p. 288–291). Na criação, a faixa etária muda atributos e dá habilidades; de adulto em
 * diante vêm complicações de idade (adulto: só se aceitar o poder geral extra de Já Vi Coisas) e, de maduro em diante,
 * níveis extras. Velhos e anciões não podem pegar Aumento de Atributo em atributos físicos.
 */
const sem = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[“”"]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const FAIXAS = HDA.idades.mecanica.faixas;
export const faixa = (id) => FAIXAS.find((f) => f.id === id) ?? FAIXAS.find((f) => f.id === "jovem");

/** Alterações de ficha de cada complicação de idade (o resto fica no texto ou é tratado durante o jogo). */
const P = (k, v) => ({ key: `system.pericias.${k}.bonus`, type: "add", value: String(v) });
const MUDANCAS = {
	abatido: [{ key: "system.attributes.pv.bonus.nivel", type: "add", value: "-2" }],
	catarata: [P("perc", -5), P("pont", -5)],
	"dedos tremulos": [P("luta", -2), P("pont", -2)],
	definhamento: [P("fort", -5)],
	"devagar, jovem!": [{ key: "system.attributes.movement.walk", type: "add", value: "-3" }],
	"juntas duras": [P("acro", -5), P("refl", -5)],
	melancolico: [{ key: "system.attributes.pm.bonus.nivel", type: "add", value: "-1" }],
	"no meu tempo...": [P("intu", -5), P("vont", -5)],
	// –5 nas perícias de Carisma, menos Intimidação (que recebe o +5 de volta).
	rabugento: [{ key: "system.modificadores.pericias.atr.car", type: "add", value: "-5" }, P("inti", 5)]
};

export const COMPLICACOES_DE_IDADE = HDA.idades.mecanica.complicacoes_de_idade.lista.map((c) => ({ ...c, id: sem(c.nome), mudancas: MUDANCAS[sem(c.nome)] ?? [] }));

/** Quantas complicações de idade a faixa pede (adulto: uma, só se aceitar Já Vi Coisas). */
export function complicacoesPedidas(f, jaViCoisas) {
	if (!f) return 0;
	if (f.id === "adulto") return jaViCoisas ? 1 : 0;
	return Number(f.complicacoes_de_idade) || 0;
}

/** Efeito da faixa na ficha (atributos, Defesa, resistências, PM, tamanho), num efeito do próprio personagem. */
export function efeitoDaIdade(f, anos) {
	const changes = [];
	for (const [k, v] of Object.entries(f.atributos ?? {})) changes.push({ key: `system.atributos.${k}.bonus`, type: "add", value: String(v) });
	if (f.id === "crianca") {
		changes.push({ key: "system.attributes.defesa.bonus", type: "add", value: "2" });
		changes.push({ key: "system.modificadores.pericias.resistencia", type: "add", value: "5" });
		// Uma categoria abaixo da raça (o gancho applyActiveEffect abaixo faz a conta; Minúsculo continua Minúsculo).
		changes.push({ key: "system.tracos.tamanho", type: "custom", value: "-1", phase: "initial", priority: 60 });
	}
	if (f.id === "adolescente") changes.push({ key: "system.attributes.pm.bonus.total", type: "add", value: "3" });
	const habilidades = (f.habilidades ?? []).map((h) => `<p><strong>${h.nome}.</strong> ${h.efeito}</p>`).join("");
	return {
		name: `Idade: ${f.nome}`,
		img: "icons/svg/clockwork.svg",
		transfer: false,
		description: `<p>Faixa etária ${f.nome.toLowerCase()}${anos ? ` (${anos} anos)` : ""}. Idades Variadas, Heróis de Arton p. 288.</p>${habilidades}`,
		system: { changes },
		flags: { [MODULE_ID]: { idade: f.id } }
	};
}

/** Dados de item de uma complicação de idade, a partir de uma complicação de modelo do compêndio. */
export function itemDeComplicacao(c, modelo) {
	const dados = foundry.utils.deepClone(modelo);
	delete dados._id;
	delete dados._stats;
	dados.name = c.nome;
	foundry.utils.setProperty(dados, "system.subtipo", "Idade");
	foundry.utils.setProperty(dados, "system.description.value", `<p>${c.efeito}</p><p><em>Complicação de idade (Heróis de Arton, p. 290).</em></p>`);
	dados.effects = c.mudancas.length ? [{ name: c.nome, img: dados.img, transfer: true, disabled: false, system: { changes: c.mudancas } }] : [];
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.complicacaoDeIdade`, c.id);
	return dados;
}

/** Faixa de idade em anos para a raça (HdA p. 289): longevos multiplicam a partir de adulto; goblins e trogs, tudo. */
export function idadeDaRaca(f, raca) {
	const r = sem(raca).replace(/\s*\(.*$/, "").replace(/\s*-\s*heranca.*$/, "");
	const grupo = HDA.idades.mecanica.idades_das_racas.grupos.find((g) => g.racas.some((x) => sem(x) === r));
	const mult = grupo?.multiplicador ?? 1;
	const aplica = mult < 1 || ["adulto", "maduro", "velho", "anciao"].includes(f.id);
	const conta = (v) => (v == null ? null : aplica ? Math.round(v * mult) : v);
	// O fim de "jovem" encosta no começo de "adulto" já multiplicado.
	const min = conta(f.idade_humana.min);
	let max = conta(f.idade_humana.max);
	if (f.id === "jovem" && mult > 1) max = Math.round(25 * mult) - 1;
	return { min, max, mult };
}

/** Velho e ancião: Aumento de Atributo em Força, Destreza ou Constituição não pode. @returns {string|null} */
export function aumentoProibidoPelaIdade(actor, item) {
	if (!opcional("idades")) return null;
	const f = actor?.getFlag?.(MODULE_ID, "idade");
	if (!["velho", "anciao"].includes(f)) return null;
	const m = String(item?.name ?? "").match(/^Aumento de Atributo \((For[çc]a|Destreza|Constitui[çc][ãa]o)\)$/i);
	return m ? `${faixa(f).nome}: não pode pegar Aumento de Atributo em ${m[1]} (Heróis de Arton, p. 289).` : null;
}

const temIdade = (actor, id) => actor?.items?.some((i) => i.getFlag?.(MODULE_ID, "complicacaoDeIdade") === id);

/** Gota: teste de Destreza ou de perícia de Destreza custa 1d6 PV (que só voltam com descanso). */
async function gota(actor, rotulo) {
	const r = await new Roll("1d6").evaluate();
	await actor.modifyTokenAttribute("attributes.pv", -r.total, true, true);
	await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Gota: ${actor.name} perde ${r.total} PV pelo teste de ${rotulo} (só recupera com descanso).` });
}

export default {
	init() {
		// A mudança "custom" de tamanho com número (Tamanho Menor sobe ou desce categorias) é tratada em
		// fixes/tamanho-criatura.mjs, no applyChange: pelo gancho do Foundry, Colossal +1 e Minúsculo –1 viravam Médio.
		// Com aquela correção desligada, fica o gancho (que só erra nas pontas).
		if (!game.settings.get(MODULE_ID, "tamanhoCriatura")) {
			Hooks.on("applyActiveEffect", (doc, change) => {
				if (change?.key !== "system.tracos.tamanho") return;
				const passo = Number(change.value);
				if (!passo) return;
				const ordem = Object.keys(CONFIG.T20?.actorSizes ?? {});
				const i = ordem.indexOf(foundry.utils.getProperty(doc, change.key));
				if (i < 0) return;
				foundry.utils.setProperty(doc, change.key, ordem[Math.max(0, Math.min(ordem.length - 1, i + passo))]);
			});
		}
		const depoisDoTeste = (actor, atributo, rotulo, resultado) => {
			if (resultado && atributo === "des" && opcional("idades") && executaAqui(actor) && temIdade(actor, "gota")) gota(actor, rotulo).catch((error) => warn("Falha na Gota.", error));
			return resultado;
		};
		wrap("CONFIG.Actor.documentClass.prototype.rollPericia", async function (wrapped, key, ...args) {
			const resultado = await wrapped(key, ...args);
			const p = this.system?.pericias?.[key];
			return depoisDoTeste(this, p?.atributo, p?.label ?? key, resultado);
		});
		wrap("CONFIG.Actor.documentClass.prototype.rollAtributo", async function (wrapped, key, ...args) {
			const resultado = await wrapped(key, ...args);
			return depoisDoTeste(this, key, "Destreza", resultado);
		});
		// Memórias Tristes: 1 natural em qualquer teste deixa pasmo por 1 rodada e frustrado até o fim do dia.
		Hooks.on("createChatMessage", (message) => {
			if (!opcional("idades")) return;
			const actor = ChatMessage.getSpeakerActor(message.speaker);
			if (!actor || !executaAqui(actor) || !temIdade(actor, "memorias tristes")) return;
			const um = message.rolls?.some((r) => r.dice?.[0]?.faces === 20 && r.dice[0].results?.some((x) => x.active && x.result === 1));
			if (!um) return;
			(async () => {
				await actor.toggleStatusEffect("pasmo", { active: true });
				await actor.toggleStatusEffect("frustrado", { active: true });
				await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${actor.name}</strong> (Memórias Tristes) tirou 1 natural: fica pasmo por 1 rodada e frustrado até o fim do dia.</p>` });
			})().catch((error) => warn("Falha em Memórias Tristes.", error));
		});
		// Tosse: em cena de ação, 1d6 no início de cada rodada; com 1, atordoado por 1 rodada.
		Hooks.on("combatRound", (combat) => {
			if (!game.user.isActiveGM || !opcional("idades")) return;
			for (const c of combat.combatants) {
				const actor = c.actor;
				if (!actor || !temIdade(actor, "tosse")) continue;
				(async () => {
					const r = await new Roll("1d6").evaluate();
					await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Tosse (${r.total === 1 ? "crise de tosse: atordoado por 1 rodada" : "nada acontece"})` });
					if (r.total === 1) await actor.toggleStatusEffect("atordoado", { active: true });
				})().catch((error) => warn("Falha na Tosse.", error));
			}
		});
	}
};
