import { MODULE_ID } from "../constants.mjs";
import { warn, wrap } from "../util.mjs";
import { darPassos } from "./tamanho-arma.mjs";
import { dadoDesarmado } from "./atributo-arma.mjs";

/**
 * Tamanho da criatura (JdA p. 106–107, Tabela 1-21; ataques desarmados p. 143; Alterar Tamanho p. 179):
 * - o ataque desarmado causa 1d3 para criaturas Pequenas e Médias; o tamanho muda o dado como muda o das
 *   armas (Minúsculo um passo a menos, Grande e Enorme um a mais, Colossal dois). O dano das armas naturais
 *   também acompanha o tamanho (Dúvidas Frequentes v1.2: "o tamanho do personagem determina [...] o dano
 *   de suas armas naturais"). Os aumentos da Briga não são passos (mesmo documento): o passo do tamanho
 *   entra por cima do dado da Briga;
 * - quando o tamanho vem de um efeito temporário (Alterar Tamanho: "seu equipamento se ajusta ao novo
 *   tamanho"), as armas acompanham: sobem ou descem os passos da diferença e não sofrem o –5 de arma de
 *   outro tamanho (esse –5 compara a arma com o tamanho natural da criatura, em tamanho-arma.mjs);
 * - o token ocupa o espaço da Tabela 1-21: 1,5 m (1 quadrado) até Médio, 3 m (2×2) Grande, 4,5 m (3×3)
 *   Enorme, 9 m (6×6) Colossal.
 * O sistema só usava o tamanho na Furtividade: o desarmado ficava em 1d3 em qualquer tamanho e o token não
 * mudava. A mudança "custom" de tamanho com número (subir ou descer categorias) virava Médio nas pontas
 * (Colossal +1, Minúsculo –1) e com valor que não fosse número, porque o Foundry troca por o valor padrão
 * quando o gancho não muda nada.
 */
export const CAMPO_TAMANHO = "system.tracos.tamanho";
const ORDEM = ["min", "peq", "med", "gra", "eno", "col"];
/** Passos de dano pelo tamanho (as categorias de arma da p. 106: reduzida, normal, aumentada, gigante). */
export const PASSO_DO_TAMANHO = { min: -1, peq: 0, med: 0, gra: 1, eno: 1, col: 2 };
/** Quadrados de lado ocupados (Tabela 1-21). */
export const QUADRADOS = { min: 1, peq: 1, med: 1, gra: 2, eno: 3, col: 6 };

const mudancasDe = (efeito) => efeito?.system?.changes ?? efeito?.changes ?? [];
export const mexeNoTamanho = (efeito) => mudancasDe(efeito).some((c) => c.key === CAMPO_TAMANHO);

/** Aplica uma mudança de tamanho: categoria escrita vale como valor; número sobe ou desce categorias. */
export function aplicarMudancaDeTamanho(atual, change) {
	const valor = String(change?.value ?? "").trim();
	if (change?.type === "override" || ORDEM.includes(valor)) return ORDEM.includes(valor) ? valor : atual;
	const passo = Number(valor);
	const i = ORDEM.indexOf(atual);
	if (!Number.isFinite(passo) || !passo || i < 0) return atual;
	return ORDEM[Math.max(0, Math.min(ORDEM.length - 1, i + passo))];
}

/**
 * Soma passos de tamanho a partir de "atual". Com teto (Crescimento Feérico: "máximo Grande"), a subida para no teto,
 * e quem já passou dele não encolhe.
 */
export function somarPassos(atual, passos, teto = null) {
	const novo = aplicarMudancaDeTamanho(atual, { value: String(passos) });
	if (!teto || !(passos > 0) || !ORDEM.includes(teto)) return novo;
	const max = ORDEM.indexOf(teto);
	return ORDEM.indexOf(novo) > max ? ORDEM[Math.max(ORDEM.indexOf(atual), max)] : novo;
}

/** Teto gravado no efeito que traz o passo (marca tamanhoMaximo, posta pela tabela de promessas). */
const tetoDoEfeito = (efeito) => {
	const teto = efeito?.flags?.[MODULE_ID]?.tamanhoMaximo;
	return ORDEM.includes(teto) ? teto : null;
};
/** O menor dos dois tetos (null = sem teto). */
const menorTeto = (a, b) => (!a ? b : !b ? a : ORDEM.indexOf(a) <= ORDEM.indexOf(b) ? a : b);

function efeitosAplicados(actor) {
	const lista = actor?.appliedEffects ?? [...(actor?.allApplicableEffects?.() ?? [])].filter((e) => e.active);
	return lista.filter((e) => !e.disabled && mexeNoTamanho(e));
}

/**
 * Tamanho natural: o da ficha mais o dos efeitos permanentes (raça, poderes), sem os temporários (magias).
 * É o tamanho para o qual as armas da criatura foram feitas.
 */
export function tamanhoNatural(actor) {
	const efetivo = actor?.system?.tracos?.tamanho ?? "med";
	const efeitos = efeitosAplicados(actor);
	if (!efeitos.some((e) => e.isTemporary)) return efetivo;
	let t = actor._source?.system?.tracos?.tamanho ?? "med";
	const mudancas = efeitos
		.filter((e) => !e.isTemporary)
		.flatMap((e) => mudancasDe(e).filter((c) => c.key === CAMPO_TAMANHO).map((c) => ({ c, teto: tetoDoEfeito(e) })))
		.sort((a, b) => (Number(a.c.priority) || 0) - (Number(b.c.priority) || 0));
	// Como na preparação: categorias (raça, poder) primeiro, os passos (+1, -1) por cima.
	for (const { c } of mudancas.filter(({ c }) => !ehPasso(c))) t = aplicarMudancaDeTamanho(t, c);
	const passos = mudancas.filter(({ c }) => ehPasso(c));
	if (!passos.length) return t;
	const total = passos.reduce((n, { c }) => n + Number(String(c.value).trim()), 0);
	return somarPassos(t, total, passos.reduce((teto, p) => menorTeto(teto, p.teto), null));
}

/** Mudança que sobe ou desce categorias (número), em vez de dizer a categoria. */
function ehPasso(change) {
	const valor = String(change?.value ?? "").trim();
	return change?.type !== "override" && !ORDEM.includes(valor) && Number.isFinite(Number(valor)) && Number(valor) !== 0;
}

/**
 * Grandão (Heróis de Arton): conta como uma categoria maior para Furtividade, manobras, espaço ocupado e alcance
 * natural. O efeito do compêndio só trazia a carga e um –2 fixo de Furtividade, que só acerta para quem é Médio (um
 * Ogro, já Grande, ia de –2 para –4 em vez de –5). O espaço do token, a manobra e o modificador de tamanho da
 * Furtividade vêm daqui, e o –2 do compêndio deixa de valer.
 */
const FURTIVIDADE_DO_GRANDAO = "system.pericias.furt.bonus";
export const ehGrandao = (item) => item?.type === "poder" && /^grandao$/.test(String(item.name ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase());
const temGrandao = (actor) => Boolean(actor?.items?.some?.(ehGrandao));

/** Tamanho para espaço ocupado e manobras: o da ficha, uma categoria acima com Grandão. */
export function tamanhoDoEspaco(actor) {
	const t = actor?.system?.tracos?.tamanho ?? "med";
	if (!temGrandao(actor)) return t;
	const i = ORDEM.indexOf(t);
	return i < 0 ? t : ORDEM[Math.min(ORDEM.length - 1, i + 1)];
}

const desarmado = (item) => /^ataque desarmado$/i.test(String(item?.name ?? "").trim());
const natural = (item) => item?.system?.proficiencia === "natural";

/** Passos de dano que o tamanho dá a esta arma agora. */
export function passosDoTamanho(item) {
	const actor = item?.actor;
	if (item?.type !== "arma" || !actor?.system?.tracos) return 0;
	const efetivo = actor.system.tracos.tamanho ?? "med";
	// Personagem: o desarmado é 1d3 para Pequeno e Médio, e o tamanho conta inteiro. Ficha de NPC já traz o
	// dano do tamanho dela: só a diferença de um efeito temporário entra.
	if (desarmado(item) && actor.type === "character") return PASSO_DO_TAMANHO[efetivo] ?? 0;
	return (PASSO_DO_TAMANHO[efetivo] ?? 0) - (PASSO_DO_TAMANHO[tamanhoNatural(actor)] ?? 0);
}

/** O dado-base da rolagem i: o da ficha, ou o da Briga/Estilo Desarmado no desarmado do personagem. */
function dadoBase(item, i) {
	const fonte = item._source?.system?.rolls?.[i]?.parts?.[0]?.[0];
	if (fonte == null) return null;
	if (desarmado(item) && item.actor?.type === "character" && /^1d3$/i.test(String(fonte).trim()) && game.settings.get(MODULE_ID, "atributoArma")) {
		try {
			return dadoDesarmado(item.actor) ?? fonte;
		} catch {
			return fonte;
		}
	}
	return fonte;
}

/** Põe o dado do tamanho nas rolagens de dano (rótulo da ficha e rolagem veem o mesmo; passos de efeitos vêm depois). */
function ajustarDadoPeloTamanho(item) {
	if (item.type !== "arma" || !item.isOwned) return;
	const passos = passosDoTamanho(item);
	const feitos = (item._t20cDadoTamanho ??= {});
	(item.system.rolls ?? []).forEach((rolagem, i) => {
		if (rolagem.type !== "dano" || !rolagem.parts?.[0]) return;
		const atual = rolagem.parts[0][0];
		const base = dadoBase(item, i);
		if (base == null) return;
		const fonte = item._source?.system?.rolls?.[i]?.parts?.[0]?.[0];
		// Só mexe no dado que ainda é o da ficha (ou o que esta conta pôs da última vez): dado trocado por outra
		// coisa nesta preparação fica como está.
		if (atual !== fonte && atual !== feitos[i]) return;
		const novo = passos ? darPassos(base, passos) : base;
		rolagem.parts[0][0] = novo;
		feitos[i] = novo;
	});
}

/* -------------------------------------------- token */

// Só tokens gravados numa cena do mundo: a lista do núcleo também traz cópias de prévia, sem id.
function tokensDo(actor) {
	const lista = actor?.isToken ? (actor.token ? [actor.token] : []) : (actor?.getDependentTokens?.({ linked: false, concreteOnly: true }) ?? []);
	return lista.filter((doc) => doc?.id && doc.parent?.id && game.scenes.get(doc.parent.id) === doc.parent && doc.parent.tokens.get(doc.id) === doc);
}

const padrao = new Set(Object.values(QUADRADOS));

async function sincronizarTokens(actor) {
	if (!game.user.isActiveGM || !actor?.system?.tracos) return;
	const lado = (a) => QUADRADOS[tamanhoDoEspaco(a)];
	// Token com tamanho fora da tabela (posto à mão pelo mestre) fica como está.
	const precisa = (doc, alvo) => alvo && doc.width === doc.height && padrao.has(doc.width) && doc.width !== alvo;
	const porCena = new Map();
	for (const doc of tokensDo(actor)) {
		const alvo = lado(doc.actor ?? actor);
		if (!doc.parent || !precisa(doc, alvo)) continue;
		if (!porCena.has(doc.parent)) porCena.set(doc.parent, []);
		porCena.get(doc.parent).push({ _id: doc.id, width: alvo, height: alvo });
	}
	for (const [cena, mudancas] of porCena) await cena.updateEmbeddedDocuments("Token", mudancas);
	if (!actor.isToken) {
		const alvo = lado(actor);
		const proto = actor.prototypeToken;
		if (proto && precisa(proto, alvo)) await actor.update({ "prototypeToken.width": alvo, "prototypeToken.height": alvo });
	}
}

const pendentes = new Map();
function agendar(actor) {
	if (!actor || !game.user.isActiveGM) return;
	const chave = actor.uuid;
	clearTimeout(pendentes.get(chave));
	pendentes.set(chave, setTimeout(() => {
		pendentes.delete(chave);
		sincronizarTokens(actor).catch((error) => warn("Falha ao ajustar o token ao tamanho.", error));
	}, 100));
}

const atorDoEfeito = (efeito) => (efeito?.parent?.documentName === "Actor" ? efeito.parent : efeito?.parent?.actor ?? null);

export default {
	id: "tamanhoCriatura",
	name: "Tamanho da criatura",
	hint: "O tamanho muda o dano do ataque desarmado e das armas naturais (Minúsculo um passo a menos, Grande e Enorme um a mais, Colossal dois) e, quando vem de magia como Alterar Tamanho, o das armas também; o token ocupa o espaço da Tabela 1-21 (Grande 2×2, Enorme 3×3, Colossal 6×6). Com Grandão, o espaço, a manobra e a Furtividade contam uma categoria acima (Heróis de Arton). JdA p. 106–107 e 143.",
	init() {
		// Mudança de tamanho que não é "override": número sobe ou desce categorias; categoria escrita vale como valor.
		// Os passos (Alterar Tamanho: +1) entram depois de todas as categorias da fase. Antes, o +1 da magia (prioridade 0)
		// vinha antes do "Grande" da raça (override, prioridade maior) e se perdia: um gigante com Alterar Tamanho
		// continuava Grande. Achado pelo usuário em 09/12/2026.
		wrap("CONFIG.ActiveEffect.documentClass.applyChange", function (wrapped, targetDoc, change, opcoes = {}, ...args) {
			// Grandão: o –2 fixo do compêndio sai; a Furtividade usa o tamanho uma categoria acima (getRollData abaixo).
			if (change?.key === FURTIVIDADE_DO_GRANDAO && targetDoc?.documentName === "Actor" && ehGrandao(change.effect?.parent) && Number(String(change.value ?? "").trim()) === -2) return {};
			if (change?.key !== CAMPO_TAMANHO || change.type === "override" || targetDoc?.documentName !== "Actor") return wrapped(targetDoc, change, opcoes, ...args);
			const pendentes = targetDoc._t20cPassosTamanho;
			if (pendentes && opcoes.modifyTarget !== false && ehPasso(change)) {
				pendentes.passos += Number(String(change.value).trim());
				pendentes.teto = menorTeto(pendentes.teto, tetoDoEfeito(change.effect));
				return {};
			}
			const atual = foundry.utils.getProperty(targetDoc, CAMPO_TAMANHO) ?? "med";
			const novo = ehPasso(change) ? somarPassos(atual, Number(String(change.value).trim()), tetoDoEfeito(change.effect)) : aplicarMudancaDeTamanho(atual, change);
			if (opcoes.modifyTarget !== false) foundry.utils.setProperty(targetDoc, CAMPO_TAMANHO, novo);
			return { [CAMPO_TAMANHO]: novo };
		});
		wrap("CONFIG.Actor.documentClass.prototype.applyActiveEffects", function (wrapped, phase, ...args) {
			const pendentes = { passos: 0, teto: null };
			this._t20cPassosTamanho = pendentes;
			try {
				return wrapped(phase, ...args);
			} finally {
				this._t20cPassosTamanho = null;
				if (pendentes.passos) {
					try {
						const atual = foundry.utils.getProperty(this, CAMPO_TAMANHO) ?? "med";
						const novo = somarPassos(atual, pendentes.passos, pendentes.teto);
						foundry.utils.setProperty(this, CAMPO_TAMANHO, novo);
						foundry.utils.setProperty(this.overrides, CAMPO_TAMANHO, novo);
					} catch (error) {
						warn("Falha ao somar os passos de tamanho.", error);
					}
				}
			}
		});
		// O sistema usa rollData.tamanho só no modificador de tamanho das perícias (Furtividade) e no detalhe da rolagem.
		wrap("CONFIG.Actor.documentClass.prototype.getRollData", function (wrapped, ...args) {
			const dados = wrapped(...args);
			try {
				if (dados && "tamanho" in dados && temGrandao(this)) dados.tamanho = CONFIG.T20?.sizeModifiers?.[tamanhoDoEspaco(this)] ?? dados.tamanho;
			} catch (error) {
				warn("Falha ao contar o Grandão na Furtividade.", error);
			}
			return dados;
		});
		wrap("CONFIG.Item.documentClass.prototype.prepareFinalAttributes", function (wrapped, ...args) {
			try {
				ajustarDadoPeloTamanho(this);
			} catch (error) {
				warn("Falha ao ajustar o dano pelo tamanho.", error);
			}
			return wrapped(...args);
		});
		Hooks.on("updateActor", (actor, mudancas) => {
			if (foundry.utils.hasProperty(mudancas, CAMPO_TAMANHO)) agendar(actor);
		});
		// Token posto na cena com o protótipo antigo (tamanho mudado antes desta correção): já nasce no espaço certo.
		Hooks.on("preCreateToken", (token) => {
			try {
				const alvo = token.actor ? QUADRADOS[tamanhoDoEspaco(token.actor)] : null;
				if (alvo && token.width === token.height && padrao.has(token.width) && token.width !== alvo) token.updateSource({ width: alvo, height: alvo });
			} catch (error) {
				warn("Falha ao ajustar o token novo ao tamanho.", error);
			}
		});
		const aoMudarEfeito = (efeito) => {
			if (mexeNoTamanho(efeito)) agendar(atorDoEfeito(efeito));
		};
		Hooks.on("createActiveEffect", aoMudarEfeito);
		Hooks.on("updateActiveEffect", aoMudarEfeito);
		Hooks.on("deleteActiveEffect", aoMudarEfeito);
		// Raça, poder ou item equipado que traz o efeito de tamanho.
		const aoMudarItem = (item) => {
			if (item?.actor && (item.effects?.some(mexeNoTamanho) || ehGrandao(item))) agendar(item.actor);
		};
		Hooks.on("createItem", aoMudarItem);
		Hooks.on("updateItem", aoMudarItem);
		Hooks.on("deleteItem", aoMudarItem);
		// Grandão posto antes desta correção: o token fica no espaço certo quando o mundo abre.
		Hooks.once("ready", () => {
			if (!game.user.isActiveGM) return;
			for (const actor of game.actors ?? []) if (temGrandao(actor)) agendar(actor);
		});
	}
};
