/**
 * Campos da própria ficha do ator (não dos itens) gravados de um jeito que o sistema não lê.
 * - Redução de dano no campo antigo: o sistema recalcula `value = base + bônus`, e as Ameaças (e a cópia
 *   do Bestiário) guardam a RD em `value` com `base` 0. Esqueleto, Golem de Ferro, dragões, Sacerdote de
 *   Aharadak… ficavam com RD 0. A migração do próprio sistema que convertia isso nunca é chamada.
 * - Tamanho na Furtividade (Tabela 1-21, JdA p. 107): os NPCs não Médios das Ameaças têm a opção
 *   "somar tamanho" desligada na Furtividade, e o valor do livro já conta com ela (Cascavel +12, Lagash +17).
 */
import { MODULE_ID } from "../constants.mjs";
import { ATORES } from "./npcs-dados.mjs";
import { NUMEROS } from "./npcs-numeros.mjs";
import { HABILIDADES } from "./npcs-habilidades.mjs";
import { setarCaminho } from "./suplementos.mjs";
import { temPromessa } from "./promessas.mjs";

function contar(stats, regra) {
	if (stats) stats[regra] = (stats[regra] ?? 0) + 1;
}

function corrigirReducoes(system, stats) {
	let mudou = false;
	for (const res of Object.values(system?.tracos?.resistencias ?? {})) {
		if (!res || typeof res !== "object") continue;
		const antigo = Number(res.value);
		if (antigo > 0 && !Number(res.base)) {
			res.base = antigo;
			contar(stats, "rd-campo-antigo");
			mudou = true;
		}
	}
	return mudou;
}

function corrigirTamanhoNaFurtividade(system, stats, actor) {
	// Só fichas de NPC completas: com a atualização parcial (o que o usuário mudou), a correção entrava no que ia ser
	// gravado e o mestre não conseguia tirar o tamanho da Furtividade de ninguém.
	if (actor?.type !== "npc") return false;
	const furt = system?.pericias?.furt;
	if (!furt || furt.size !== false) return false;
	furt.size = true;
	contar(stats, "furtividade-tamanho");
	return true;
}

/** Entrada da varredura de NPCs: pelo id do ator no compêndio (conferindo o nome) ou pela origem da cópia. */
function entradaDoNpc(actor, tabela = ATORES) {
	const doId = tabela[actor._id];
	if (doId && doId.nome === actor.name) return doId;
	const origem = actor._stats?.compendiumSource ?? actor.flags?.core?.sourceId ?? "";
	const id = origem.match(/\.Actor\.(\w{16})$/)?.[1];
	return id ? tabela[id] : null;
}

function juntar(lista, valores) {
	let mudou = false;
	for (const v of valores) {
		if (lista.includes(v)) continue;
		lista.push(v);
		mudou = true;
	}
	return mudou;
}

/**
 * Fichas do livro conferidas uma a uma (npcs-dados.mjs): mortos-vivos marcados como humanoides, Int nula,
 * imunidades do texto, tipos de dano que faltavam, números errados, CD de cada habilidade, recarga, cura
 * acelerada, sentidos, imunidade a crítico e dano à metade. Roda antes da conversão da RD (o Vampiro tinha
 * RD geral 10 além do "10/luz").
 */
function corrigirNpcDoLivro(actor, stats) {
	if (actor.type !== "npc") return false;
	const entrada = entradaDoNpc(actor);
	if (!entrada) return false;
	let mudou = false;
	for (const [caminho, valor] of Object.entries(entrada.patch)) if (setarCaminho(actor, caminho, valor)) mudou = true;
	const ic = actor.system?.tracos?.ic;
	if (entrada.ic.length && ic) {
		ic.value = Array.isArray(ic.value) ? ic.value : [...(ic.value ?? [])];
		if (juntar(ic.value, entrada.ic)) mudou = true;
	}
	const sentidos = actor.system?.attributes?.sentidos;
	if (entrada.sentidos.length && sentidos) {
		sentidos.value = Array.isArray(sentidos.value) ? sentidos.value : [...(sentidos.value ?? [])];
		if (juntar(sentidos.value, entrada.sentidos)) mudou = true;
	}
	if (Object.keys(entrada.flags).length) {
		const flags = ((actor.flags ??= {})[MODULE_ID] ??= {});
		for (const [k, v] of Object.entries(entrada.flags)) {
			if (JSON.stringify(flags[k]) === JSON.stringify(v)) continue;
			flags[k] = structuredClone(v);
			mudou = true;
		}
	}
	for (const item of actor.items ?? []) {
		const correcao = entrada.itens[item._id];
		if (!correcao || correcao.nome !== item.name) continue;
		for (const [caminho, valor] of Object.entries(correcao.patch)) if (setarCaminho(item, caminho, valor)) mudou = true;
		const flags = ((item.flags ??= {})[MODULE_ID] ??= {});
		for (const [k, v] of Object.entries(correcao.flags)) {
			if (flags[k] === v) continue;
			flags[k] = v;
			mudou = true;
		}
	}
	if (mudou) contar(stats, "npc-do-livro");
	return mudou;
}

/** Troca o valor do campo só se ele ainda for o do compêndio ("de"): o que o mestre mudou na ficha fica. */
function trocar(doc, caminho, de, para) {
	const atual = foundry.utils.getProperty(doc, caminho);
	if (atual !== de) return false;
	foundry.utils.setProperty(doc, caminho, para);
	return true;
}

/**
 * Números do Bestiário de Arton conferidos contra o livro (npcs-numeros.mjs, segunda caça de 09/12/2026). A arma leve
 * que o livro calcula com Destreza ganha o atributo no ataque: sem a opção de acuidade do sistema (desligada por
 * padrão), ela atacava com Força e ficava 2 a 7 pontos abaixo do livro. Também o PV com o separador de milhar perdido
 * (Avatar de Thyatis com 1 PV em vez de 1.140) e dano, bônus de ataque, Defesa e resistências diferentes do livro.
 */
function corrigirNumerosDoLivro(actor, stats) {
	if (actor.type !== "npc") return false;
	const entrada = entradaDoNpc(actor, NUMEROS);
	if (!entrada) return false;
	let mudou = false;
	// O PV atual só muda junto com o máximo ainda errado. Depois de importada (máximo gravado certo), a criatura ferida
	// que parar por acaso no número antigo não volta curada no F5.
	const max = entrada.ator.find((m) => m.c.endsWith(".pv.max"));
	const maxErrado = !max || foundry.utils.getProperty(actor, max.c) === max.de;
	for (const m of entrada.ator) {
		if (m.c.endsWith(".pv.value") && !maxErrado) continue;
		if (trocar(actor, m.c, m.de, m.para)) mudou = true;
	}
	for (const item of actor.items ?? []) {
		const c = entrada.itens[item._id];
		if (!c || c.nome !== item.name) continue;
		const rolls = item.system?.rolls ?? [];
		const ataque = rolls.find((r) => r.type === "ataque");
		const dano = rolls.find((r) => r.type === "dano");
		if (c.atributo && Array.isArray(ataque?.parts?.[1]) && !ataque.parts[1][1]) {
			ataque.parts[1][1] = c.atributo;
			mudou = true;
		}
		if (c.extra && Array.isArray(ataque?.parts)) {
			const parte = ataque.parts[2] ?? ["", ""];
			if (String(parte[0] ?? "") === c.extra.de) {
				ataque.parts[2] = parte;
				parte[0] = c.extra.para;
				mudou = true;
			}
		}
		if (c.dano && Array.isArray(dano?.parts?.[0]) && dano.parts[0][0] === c.dano.de) {
			dano.parts[0][0] = c.dano.para;
			mudou = true;
		}
	}
	if (mudou) contar(stats, "npc-numeros-do-livro");
	return mudou;
}

const NOME_DA_CONDICAO = {
	abalado: "Abalado", alquebrado: "Alquebrado", apavorado: "Apavorado", atordoado: "Atordoado", caido: "Caído", cego: "Cego",
	confuso: "Confuso", debilitado: "Debilitado", desprevenido: "Desprevenido", emchamas: "Em Chamas", enfeiticado: "Enfeitiçado",
	enjoado: "Enjoado", exausto: "Exausto", fascinado: "Fascinado", fatigado: "Fatigado", fraco: "Fraco", frustrado: "Frustrado",
	imovel: "Imóvel", inconsciente: "Inconsciente", lento: "Lento", ofuscado: "Ofuscado", pasmo: "Pasmo", sangrando: "Sangrando",
	surdo: "Surdo", vulneravel: "Vulnerável"
};
const SEM_DURACAO = { value: null, units: "seconds", expiry: null };

/** Condição no cartão: o nome igual ao da condição faz o sistema aplicar a condição de verdade. */
function efeitoDeCondicao(id, { c, d }) {
	const rolada = d !== "1r" && d !== "cena" ? d : null;
	return {
		_id: id,
		name: NOME_DA_CONDICAO[c],
		img: `systems/tormenta20/icons/conditions/${c === "emchamas" ? "em-chamas" : c}.svg`,
		type: "base",
		transfer: false,
		disabled: false,
		duration: d === "1r" ? { value: 1, units: "rounds", expiry: "turnStart" } : { ...SEM_DURACAO },
		description: "",
		system: { changes: [], onuse: false },
		flags: { [MODULE_ID]: { habilidade: true, ...(rolada ? { duracaoRolada: rolada } : {}) } }
	};
}

/** Dano a mais na janela de uso das armas listadas (como a Pancada Estonteante dos jogadores). */
function opcaoDeDano(id, { nome, dano, armas }) {
	return {
		_id: id,
		name: nome,
		img: "icons/svg/sword.svg",
		type: "base",
		transfer: true,
		disabled: true,
		duration: { ...SEM_DURACAO },
		description: "",
		system: {
			changes: [{ key: "dano", type: "add", value: dano, phase: "initial", priority: null }],
			onuse: true,
			abilityUse: { description: "", automatic: false, aumenta: false, custo: null, names: [...armas], types: [] }
		},
		flags: { [MODULE_ID]: { habilidade: true } }
	};
}

/**
 * Habilidades de criatura que impõem condição, causam dano ou pedem resistência e vinham só com texto
 * (npcs-habilidades.mjs, gerado por dev/gerar-npcs-habilidades.cjs; revisão do bestiário de 09/12/2026). O cartão da
 * habilidade passa a trazer o botão da condição (com a resistência de cada alvo rolada no clique), o dano ou a perda de
 * PV, e o "1d4 rodadas" do texto é rolado quando o cartão sai (fixes/duracao-rolada.mjs).
 */
function corrigirHabilidadesDoLivro(actor, stats) {
	if (actor.type !== "npc") return false;
	const entrada = entradaDoNpc(actor, HABILIDADES);
	if (!entrada) return false;
	let mudou = false;
	for (const item of actor.items ?? []) {
		const h = entrada.itens[item._id];
		if (!h || h.nome !== item.name) continue;
		const efeitos = (item.effects ??= []);
		const system = (item.system ??= {});
		// Medo de Altura e Rolamento Defensivo já trazem a condição pelas promessas: o cartão não repete o botão.
		const condicoes = temPromessa(item) ? [] : (h.efeitos ?? []).map((e, i) => [e, i]).filter(([e]) => !efeitos.some((x) => x?.name === NOME_DA_CONDICAO[e.c] && !String(x?._id ?? "").includes("h20c")));
		const novos = [...condicoes.map(([e, i]) => efeitoDeCondicao(`${item._id.slice(0, 11)}h20c${i}`, e)), ...(h.opcoes ?? []).map((o, i) => opcaoDeDano(`${item._id.slice(0, 11)}h20o${i}`, o))];
		for (const novo of novos) {
			if (efeitos.some((e) => (typeof e === "string" ? e : e?._id) === novo._id)) continue;
			efeitos.push(novo);
			mudou = true;
		}
		const rolls = (system.rolls ??= []);
		for (const r of h.rolagens ?? []) {
			if (rolls.some((x) => x.name === r.nome)) continue;
			let n = 0;
			while (rolls.some((x) => x.key === `${r.type}${n}`)) n++;
			rolls.push({ name: r.nome, key: `${r.type}${n}`, type: r.type, parts: [[r.formula, r.tipo, ""]], versatil: "", adaptavel: "" });
			mudou = true;
		}
		if (h.resistencia) {
			const res = (system.resistencia ??= {});
			if (!res.txt) {
				res.txt = h.resistencia;
				mudou = true;
			}
		}
	}
	if (mudou) contar(stats, "npc-habilidades-do-livro");
	return mudou;
}

/** @returns {boolean} se mudou algo */
export function corrigirFicha(actor, stats) {
	const system = actor?.system;
	if (!system) return false;
	let mudou = corrigirNpcDoLivro(actor, stats);
	if (corrigirNumerosDoLivro(actor, stats)) mudou = true;
	if (corrigirHabilidadesDoLivro(actor, stats)) mudou = true;
	if (corrigirReducoes(system, stats)) mudou = true;
	if (corrigirTamanhoNaFurtividade(system, stats, actor)) mudou = true;
	return mudou;
}
