import { MODULE_ID } from "../constants.mjs";
import { escapar } from "../criador/regras.mjs";
import { warn, wrap } from "../util.mjs";
import { decideAqui } from "./poderes-automaticos.mjs";
import { perguntar } from "./escolhas-de-magia.mjs";
import { ATRIBUTOS, PERICIAS } from "./escolhas-dados.mjs";

/**
 * Poderes em que o jogador escolhe perícias ou atributos ("treinado em duas perícias a sua escolha", "+1 em um atributo",
 * "escolha uma perícia baseada em Inteligência: soma seu Carisma nela", "gaste 2 PM para +5 na perícia escolhida") não
 * faziam nada, ou o efeito do sistema valia para todas as perícias (Especialista, Foco em Perícia, Herança de Ramknal).
 * Correção: ao receber o poder (ou ao abrir o mundo, se ainda não escolheu), uma janela pede a escolha e o poder ganha um
 * efeito só nas perícias ou atributos escolhidos. Quando o número cresce (Especialista com mais Inteligência, Ao Sabor do
 * Destino no 11º e 16º nível), pergunta de novo.
 */
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const FLAG_PERICIA = "escolhaDePericia";
const FLAG_ATRIBUTO = "escolhaDeAtributo";
const ATRS = ["for", "des", "con", "int", "sab", "car"];
const nivelDe = (actor) => Number(actor?.system?.attributes?.nivel?.value) || 1;
const nomeAtributo = (k) => game.i18n.localize(CONFIG.T20?.atributos?.[k] ?? k);

/** Ao Sabor do Destino (JdA p. 133): perícia no 6º, 11º e 16º nível; atributo no 9º, 14º e 19º; Defesa e dano crescem. */
const AO_SABOR = { pericias: [6, 11, 16], atributos: [9, 14, 19], defesa: [7, 12, 17], dano: [8, 13, 18] };
const contaNiveis = (lista, nivel) => lista.filter((n) => nivel >= n).length;

function quantidade(expr, item, tipo) {
	const actor = item.actor;
	if (item.name === "Ao Sabor do Destino") return contaNiveis(AO_SABOR[tipo], nivelDe(actor));
	const atr = (k) => Number(actor?.system?.atributos?.[k]?.value) || 0;
	if (typeof expr === "number") return expr;
	if (expr === "int") return Math.max(0, atr("int"));
	if (expr === "max(1,int)") return Math.max(1, atr("int"));
	return Number(expr) || 1;
}

const casaSubtipo = (r, item) => !r.subtipos || r.subtipos.some((s) => slug(s) === slug(item.system?.subtipo));
function regraDe(lista, item) {
	const doNome = lista.filter((r) => r.poder === item.name);
	return doNome.find((r) => casaSubtipo(r, item)) ?? (doNome.length === 1 && !item.system?.subtipo ? doNome[0] : null);
}
export const regraDePericia = (item) => regraDe(PERICIAS, item);
export const regraDeAtributo = (item) => (regraDe(ATRIBUTOS, item)?.uso === "outro" ? null : regraDe(ATRIBUTOS, item));

/** Rótulo da perícia como o sistema usa no teste (é o nome que o efeito de uso compara). */
const rotuloPericia = (actor, k) => {
	const p = actor.system?.pericias?.[k];
	const r = p?.label || CONFIG.T20?.pericias?.[k]?.label || k;
	return game.i18n.localize(r);
};
const ehOficio = (actor, k) => Boolean(CONFIG.T20?.pericias?.[k]?.crafting) || /^of[ií]cio/i.test(rotuloPericia(actor, k));

/** Perícias que a regra deixa escolher ("ofic" vira os Ofícios; "treinadas" corta as não treinadas). */
function opcoesDePericia(actor, regra, jaEscolhidas) {
	const todas = Object.keys(actor.system?.pericias ?? {});
	let chaves = regra.lista ? regra.lista.flatMap((k) => (k === "ofic" ? todas.filter((x) => ehOficio(actor, x)) : [k])) : todas;
	chaves = [...new Set(chaves)].filter((k) => actor.system.pericias[k] && !jaEscolhidas.includes(k));
	if (regra.treinadas) chaves = chaves.filter((k) => actor.system.pericias[k].treinado);
	if (regra.efeito === "treinado") chaves = chaves.filter((k) => !actor.system.pericias[k].treinado);
	return chaves.map((k) => ({ valor: k, rotulo: rotuloPericia(actor, k) })).sort((a, b) => a.rotulo.localeCompare(b.rotulo));
}

const TEXTO = {
	treinado: () => "fica treinado na perícia escolhida",
	bonus: (r) => `recebe +${r.valor} na perícia escolhida`,
	somaCar: () => "soma o Carisma na perícia escolhida",
	chaveInt: () => "usa Inteligência como atributo-chave da perícia escolhida",
	chaveCar: () => "usa Carisma como atributo-chave da perícia escolhida",
	mais5por2: () => "pode gastar 2 PM para +5 no teste da perícia escolhida",
	dobraTreino: () => "pode gastar 1 PM para dobrar o bônus de treinamento na perícia escolhida",
	lembrete: (r) => `pode ${r.resumo ?? "usar o poder"} na perícia escolhida`
};

/** Efeitos de uso que o próprio sistema pôs no poder (valiam para toda perícia): o nosso os substitui. */
const efeitosDoSistema = (item) => item.effects.filter((e) => !e.getFlag(MODULE_ID, FLAG_PERICIA) && (e.system?.onuse || e.flags?.tormenta20?.onuse) && (e.system?.changes ?? []).every((c) => c.key === "roll"));

/** Cria ou refaz o efeito do poder para as perícias escolhidas. */
async function aplicarPericias(item, regra, chaves) {
	const actor = item.actor;
	const rotulos = chaves.map((k) => rotuloPericia(actor, k));
	const doSistema = efeitosDoSistema(item);
	let dados;
	const base = { name: `${item.name} (${rotulos.join(", ")})`, img: item.img, type: "base", transfer: true, flags: { [MODULE_ID]: { [FLAG_PERICIA]: true } } };
	const uso = (changes, custo, extra = {}) => ({
		...base,
		disabled: true,
		system: { onuse: true, changes: changes.map((c) => ({ phase: "initial", priority: null, ...c })), abilityUse: { description: regra.resumo ? `<p>${escapar(regra.resumo)}.</p>` : "", automatic: false, aumenta: false, custo, names: rotulos, types: ["skill"] } },
		flags: { [MODULE_ID]: { [FLAG_PERICIA]: true, ...extra } }
	});
	switch (regra.efeito) {
		case "treinado":
			dados = { ...base, system: { changes: chaves.map((k) => ({ key: `system.pericias.${k}.treinado`, type: "override", value: "true", phase: "initial", priority: 20 })) } };
			break;
		case "bonus":
			dados = { ...base, system: { changes: chaves.map((k) => ({ key: `system.pericias.${k}.bonus`, type: "add", value: String(regra.valor ?? 2), phase: "initial", priority: null })) } };
			break;
		case "somaCar":
			dados = { ...base, system: { changes: chaves.map((k) => ({ key: `system.pericias.${k}.bonus`, type: "add", value: "@car", phase: "initial", priority: null })) } };
			break;
		case "chaveInt":
		case "chaveCar":
			dados = { ...base, system: { changes: chaves.map((k) => ({ key: `system.pericias.${k}.atributo`, type: "override", value: regra.efeito === "chaveInt" ? "int" : "car", phase: "initial", priority: 20 })) } };
			break;
		case "mais5por2":
			dados = uso([{ key: "roll", type: "add", value: "5" }], 2);
			break;
		case "dobraTreino":
			dados = uso([{ key: "roll", type: "add", value: "@treino" }], 1);
			break;
		case "lembrete": {
			// Foco em Perícia já traz a rolagem de dois dados (kh): fica, só nas perícias escolhidas.
			const mudancas = doSistema.flatMap((e) => e.system.changes.map((c) => ({ key: c.key, type: c.type, value: String(c.value) })));
			const escolher10 = /escolher 10/i.test(regra.resumo ?? "");
			dados = uso(mudancas, 1, escolher10 ? { escolher10: true } : {});
			break;
		}
		default:
			return;
	}
	if (doSistema.length && regra.efeito !== "treinado") await item.deleteEmbeddedDocuments("ActiveEffect", doSistema.map((e) => e.id));
	const atual = item.effects.find((e) => e.getFlag(MODULE_ID, FLAG_PERICIA));
	if (atual) await atual.update(dados);
	else await item.createEmbeddedDocuments("ActiveEffect", [dados]);
}

async function escolherPericias(item, regra) {
	const actor = item.actor;
	const marca = item.getFlag(MODULE_ID, FLAG_PERICIA) ?? {};
	const total = quantidade(regra.quantidade, item, "pericias");
	const feitas = marca.pericias ?? [];
	const faltam = total - feitas.length;
	if (faltam <= 0 || (marca.recusadoAte ?? 0) >= total) return;
	// Ao Sabor do Destino: perícias diferentes das de outros poderes iguais não se aplicam; aqui só não repete.
	const opcoes = opcoesDePericia(actor, regra, feitas);
	if (!opcoes.length) return;
	const r = await perguntar({
		titulo: `${item.name}: escolha ${faltam > 1 ? `${faltam} perícias` : "a perícia"}`,
		texto: `${escapar(actor.name)} ${TEXTO[regra.efeito]?.(regra) ?? "escolhe a perícia"} (<strong>${escapar(item.name)}</strong>).`,
		opcoes,
		max: faltam
	});
	if (r === null) return void adiados.add(`${item.id}:p`);
	if (!Array.isArray(r)) return item.setFlag(MODULE_ID, FLAG_PERICIA, { ...marca, recusadoAte: total });
	const todas = [...feitas, ...r];
	await aplicarPericias(item, regra, todas);
	await item.setFlag(MODULE_ID, FLAG_PERICIA, { ...marca, pericias: todas });
}

/** Distribuir pontos (Rei Mercenário: 3 pontos entre os atributos do Caminho). */
async function distribuir({ titulo, texto, atributos, pontos }) {
	const linhas = atributos.map((k) => `<label class="t20c-check">${escapar(nomeAtributo(k))} <input type="number" name="${k}" value="0" min="0" max="${pontos}" step="1" style="width:4em"></label>`).join("");
	for (;;) {
		const r = await foundry.applications.api.DialogV2.wait({
			window: { title: titulo, icon: "fa-solid fa-dumbbell" },
			content: `<p>${texto}</p><div class="t20c-apagar-lista">${linhas}</div>`,
			buttons: [
				{
					action: "ok",
					label: "Distribuir",
					icon: "fa-solid fa-check",
					default: true,
					callback: (event, botao) => {
						const valores = Object.fromEntries(atributos.map((k) => [k, Math.max(0, Number(botao.form.elements[k]?.value) || 0)]));
						const soma = Object.values(valores).reduce((a, b) => a + b, 0);
						if (soma !== pontos) {
							ui.notifications.warn(`Distribua exatamente ${pontos} pontos.`);
							return false;
						}
						return valores;
					}
				},
				{ action: "depois", label: "Agora não", icon: "fa-solid fa-clock" }
			],
			rejectClose: false
		});
		if (r === false) continue;
		return r && typeof r === "object" ? r : null;
	}
}

async function aplicarAtributos(item, pontos) {
	const changes = Object.entries(pontos)
		.filter(([, v]) => v)
		.map(([k, v]) => ({ key: `system.atributos.${k}.bonus`, type: "add", value: String(v), phase: "initial", priority: null }));
	const nomes = Object.entries(pontos).filter(([, v]) => v).map(([k, v]) => `${nomeAtributo(k)} +${v}`);
	const dados = { name: `${item.name} (${nomes.join(", ")})`, img: item.img, type: "base", transfer: true, system: { changes }, flags: { [MODULE_ID]: { [FLAG_ATRIBUTO]: true } } };
	const atual = item.effects.find((e) => e.getFlag(MODULE_ID, FLAG_ATRIBUTO));
	if (atual) await atual.update(dados);
	else await item.createEmbeddedDocuments("ActiveEffect", [dados]);
}

/** Caminho do Vassalo (Soldado ou Governante): o poder que o nome indica, senão pergunta. */
function caminhoDoVassalo(actor) {
	const nomes = actor.itemTypes.poder.map((p) => slug(p.name));
	if (nomes.some((n) => n.includes("caminho do soldado"))) return "Caminho do Soldado";
	if (nomes.some((n) => n.includes("caminho do governante"))) return "Caminho do Governante";
	return null;
}

async function escolherAtributos(item, regra) {
	const actor = item.actor;
	const marca = item.getFlag(MODULE_ID, FLAG_ATRIBUTO) ?? {};
	if (regra.uso === "atributo-chave-de-magias") {
		if (marca.atributos?.length || marca.recusadoAte) return;
		const r = await perguntar({ titulo: `${item.name}: atributo-chave`, texto: `${escapar(actor.name)}: escolha o atributo-chave das suas magias arcanas e divinas.`, opcoes: ["int", "sab", "car"].map((k) => ({ valor: k, rotulo: nomeAtributo(k) })), max: 1 });
		if (r === null) return void adiados.add(`${item.id}:a`);
		return item.setFlag(MODULE_ID, FLAG_ATRIBUTO, Array.isArray(r) ? { atributos: r } : { recusadoAte: 1 });
	}
	// Rei Mercenário: 3 pontos para distribuir entre os atributos do Caminho.
	if (regra.opcoes && !Array.isArray(regra.opcoes)) {
		if (marca.pontos || marca.recusadoAte) return;
		let caminho = caminhoDoVassalo(actor);
		if (!caminho) {
			const r = await perguntar({ titulo: `${item.name}: qual Caminho?`, texto: `${escapar(actor.name)}: qual Caminho você escolheu?`, opcoes: Object.keys(regra.opcoes).map((k) => ({ valor: k, rotulo: k })), max: 1 });
			if (r === null) return void adiados.add(`${item.id}:a`);
			if (!Array.isArray(r)) return item.setFlag(MODULE_ID, FLAG_ATRIBUTO, { recusadoAte: 1 });
			caminho = r[0];
		}
		const pontos = await distribuir({ titulo: `${item.name}: ${caminho}`, texto: `${escapar(actor.name)} distribui ${regra.valor} pontos de atributo como quiser.`, atributos: regra.opcoes[caminho], pontos: regra.valor });
		if (!pontos) return void adiados.add(`${item.id}:a`);
		await aplicarAtributos(item, pontos);
		return item.setFlag(MODULE_ID, FLAG_ATRIBUTO, { caminho, pontos });
	}
	const total = quantidade(regra.quantidade, item, "atributos");
	const feitas = marca.atributos ?? [];
	const faltam = total - feitas.length;
	if (faltam <= 0 || (marca.recusadoAte ?? 0) >= total) return;
	let escolhidos;
	if (regra.aleatorio) {
		// Herança de Al-Gazara: 1d6 define o atributo (1 = Força … 6 = Carisma).
		escolhidos = [];
		for (let i = 0; i < faltam; i++) {
			const roll = await new Roll("1d6").evaluate();
			const k = ATRS[roll.total - 1];
			escolhidos.push(k);
			await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${item.name}: +1 em ${nomeAtributo(k)}` });
		}
	} else {
		const opcoes = ATRS.filter((k) => !feitas.includes(k)).map((k) => ({ valor: k, rotulo: nomeAtributo(k) }));
		const r = await perguntar({ titulo: `${item.name}: escolha ${faltam > 1 ? `${faltam} atributos diferentes` : "o atributo"}`, texto: `${escapar(actor.name)} recebe +${regra.valor ?? 1} em ${faltam > 1 ? "cada atributo escolhido" : "um atributo"} (<strong>${escapar(item.name)}</strong>).`, opcoes, max: faltam });
		if (r === null) return void adiados.add(`${item.id}:a`);
		if (!Array.isArray(r)) return item.setFlag(MODULE_ID, FLAG_ATRIBUTO, { ...marca, recusadoAte: total });
		escolhidos = r;
	}
	const todas = [...feitas, ...escolhidos];
	await aplicarAtributos(item, Object.fromEntries(todas.map((k) => [k, regra.valor ?? 1])));
	await item.setFlag(MODULE_ID, FLAG_ATRIBUTO, { ...marca, atributos: todas });
}

/** Ao Sabor do Destino: o efeito do sistema tem Defesa e dano 0; aqui crescem com o nível (+1/+2/+3). */
async function aoSaborDoDestino(item) {
	if (item.name !== "Ao Sabor do Destino") return;
	const nivel = nivelDe(item.actor);
	const defesa = contaNiveis(AO_SABOR.defesa, nivel);
	const dano = contaNiveis(AO_SABOR.dano, nivel);
	const ef = item.effects.find((e) => !e.system?.onuse && (e.system?.changes ?? []).some((c) => c.key === "system.attributes.defesa.bonus"));
	if (!ef) return;
	const changes = ef.system.changes.map((c) => ({ ...c, value: c.key === "system.attributes.defesa.bonus" ? String(defesa) : c.key === "system.modificadores.dano.geral" ? String(dano) : c.value }));
	if (changes.every((c, i) => String(c.value) === String(ef.system.changes[i].value))) return;
	await ef.update({ "system.changes": changes });
}

const emAndamento = new Set();
const deNovo = new Set();
/** "Agora não": não pergunta de novo nesta sessão (só ao recarregar o mundo). */
const adiados = new Set();
async function escolherTudo(actor) {
	if (actor?.type !== "character" || !decideAqui(actor)) return;
	// Poder recebido com a janela aberta: pergunta depois desta rodada (antes ficava sem perguntar até recarregar).
	if (emAndamento.has(actor.id)) return void deNovo.add(actor.id);
	emAndamento.add(actor.id);
	try {
		for (const item of actor.itemTypes.poder) {
			await aoSaborDoDestino(item);
			const rp = regraDePericia(item);
			if (rp && !adiados.has(`${item.id}:p`)) await escolherPericias(item, rp);
			const ra = regraDeAtributo(item);
			if (ra && !adiados.has(`${item.id}:a`)) await escolherAtributos(item, ra);
		}
	} finally {
		emAndamento.delete(actor.id);
	}
	if (deNovo.delete(actor.id)) await escolherTudo(actor);
}

/** Atributo-chave escolhido na Conjuração Unificada (lido pelo cálculo do atributo de conjuração). */
export function atributoUnificado(actor) {
	const p = actor?.itemTypes?.poder?.find((i) => i.name === "Conjuração Unificada");
	return p?.getFlag(MODULE_ID, FLAG_ATRIBUTO)?.atributos?.[0] ?? null;
}

export default {
	id: "escolhasDePericia",
	name: "Escolhas de perícia e atributo dos poderes",
	hint: "Poderes que pedem perícias ou atributos à escolha (Treinamento em Perícia, Educação Privilegiada, Heranças Eruditas, Especialista, Foco em Perícia, Herança de Ramknal, Aspirante a Herói, Dons, Rei Mercenário, Ao Sabor do Destino…) perguntam a escolha e passam a valer só nela. Ao Sabor do Destino ganha Defesa e dano pelo nível.",
	init() {
		const tentar = (actor) => escolherTudo(actor).catch((error) => warn("Falha na escolha de perícias do poder.", error));
		Hooks.once("ready", async () => {
			for (const actor of game.actors.filter((a) => a.type === "character")) await tentar(actor);
		});
		Hooks.on("createItem", (item) => {
			if (item.parent?.documentName !== "Actor") return;
			if (item.type === "poder" || item.type === "classe") tentar(item.parent);
		});
		// Subir de nível (classe) ou mudar a Inteligência: Especialista e Ao Sabor do Destino pedem mais escolhas.
		Hooks.on("updateItem", (item, mudanca) => {
			if (item.type === "classe" && item.parent?.documentName === "Actor" && foundry.utils.hasProperty(mudanca, "system.niveis")) tentar(item.parent);
		});
		Hooks.on("updateActor", (actor, mudanca) => {
			if (foundry.utils.hasProperty(mudanca, "system.atributos.int")) tentar(actor);
		});
		// "Gastar 1 PM para escolher 10" (Maestria em Perícia, Herança de Pelágia): com o efeito marcado, o d20 vira 10.
		wrap("tormenta20.applications.AbilityUseDialog.create", async function (wrapped, item, ...args) {
			const resultado = await wrapped(item, ...args);
			try {
				if (resultado && item?.type === "pericia" && Array.isArray(item.parts)) {
					const marcados = foundry.utils.expandObject(resultado).aprs ?? {};
					const dez = (item.applicableOnUseEffects ?? []).some((ef) => marcados[ef.id]?.aplica && ef.getFlag?.(MODULE_ID, "escolher10"));
					if (dez && /d20/.test(String(item.parts[0]))) item.parts[0] = "10";
				}
			} catch (error) {
				warn("Falha ao escolher 10 pelo poder.", error);
			}
			return resultado;
		});
	}
};
