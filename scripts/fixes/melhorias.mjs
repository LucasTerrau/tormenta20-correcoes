import { MODULE_ID } from "../constants.mjs";
import { calcularCusto } from "../magia/regras.mjs";
import { warn, wrap } from "../util.mjs";

/**
 * Melhorias, materiais especiais e encantos dos itens (JdA p. 164–167 e 333–339; Dúvidas Frequentes v1.2):
 * - preço (Tabela 3-7, 3-9 e 8-7): +T$ 300/3.000/9.000/18.000 pelo total de melhorias (material especial conta
 *   como melhoria e soma o preço do material), +T$ 18.000/36.000/72.000 pelos encantos. Itens específicos têm o
 *   preço da tabela e não recebem encantos;
 * - limites: até quatro melhorias, um material, até três encantos; Pungente exige Certeira, Atroz exige Cruel,
 *   Sob Medida exige Ajustada, Harmonizada exige outra melhoria; não pode ser precisa e maciça, nem reforçada e
 *   delicada; Delicada e Selada só em armadura pesada; Mira Telescópica só em arma de disparo (exceto fundas).
 *   Energética e Magnífica exigem Formidável, Lancinante exige Dilacerante, Guardião exige Defensor; esses quatro
 *   contam como dois encantos, com o pré-requisito dentro (um item médio, de dois encantos, pode tê-los);
 * - Discreto e mitral: o item ocupa –1 espaço (mínimo 1), cada um (o benefício do material acumula com os das
 *   melhorias, p. 166);
 * - Madeira Tollon (arma): as habilidades ativadas no ataque custam –1 PM. Reduções de custo não acumulam (p. 226)
 *   e nenhuma habilidade fica abaixo de 1 PM. Harmonizada faz o mesmo para a habilidade escolhida;
 * - Mira Telescópica: o alcance da arma sobe uma categoria (curto para médio, médio para longo);
 * - Equilibrada: +2 nos testes de manobra (não no ataque comum; somada na opção Manobra, em testes.mjs).
 * O sistema copiava os efeitos das melhorias para o item e não mudava o preço, não conferia limite nem
 * pré-requisito, e deixava Equilibrada como +2 em qualquer ataque.
 */
export const MELHORIA_PRECO = [0, 300, 3000, 9000, 18000];
export const MELHORIA_CD = [0, 5, 10, 15, 20];
export const ENCANTO_PRECO = [0, 18000, 36000, 72000];
export const ENCANTO_CD = [0, 10, 15, 20];

/**
 * Preço adicional dos materiais especiais (JdA Tabela 3-9; casco de monstro, lanajuste e prata: Ameaças de Arton
 * Tabela 3-4). Couraça de kaiju, couro de bulette, cristal de sol, pena de kraken e quitina não têm preço no livro
 * (não são vendidos).
 */
export const MATERIAIS = {
	"aco-rubi": { arma: 6000, armaduraLeve: 3000, armaduraPesada: 6000, escudo: 3000, esoterico: 6000 },
	adamante: { arma: 3000, armaduraLeve: 6000, armaduraPesada: 18000, escudo: 6000, esoterico: 3000 },
	"gelo eterno": { arma: 600, armaduraLeve: 1500, armaduraPesada: 3000, escudo: 1500, esoterico: 3000 },
	"madeira tollon": { arma: 1500, escudo: 1500, esoterico: 1500 },
	"materia vermelha": { arma: 1500, armaduraLeve: 6000, armaduraPesada: 18000, escudo: 6000, esoterico: 3000 },
	mitral: { arma: 1500, armaduraLeve: 1500, armaduraPesada: 12000, escudo: 1500, esoterico: 3000 },
	"casco de monstro": { arma: 750, armaduraLeve: 750, armaduraPesada: 6000, escudo: 750, esoterico: 6000 },
	lanajuste: { arma: 600, armaduraLeve: 1500, armaduraPesada: 3000, escudo: 1500, esoterico: 3000 },
	prata: { arma: 600, armaduraLeve: 1500, armaduraPesada: 3000, escudo: 1500, esoterico: 400 }
};

/** Encantos que contam como dois, com o pré-requisito que já está dentro da conta. */
const DOIS_ENCANTOS = { energetica: "formidavel", magnifica: "formidavel", lancinante: "dilacerante", guardiao: "defensor" };

export const normal = (t) =>
	String(t ?? "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/\s*\((arma|armadura|escudo|esoterico)\)\s*$/, "")
		.trim();

/** Classe do item para a Tabela 3-9. */
export function classeDoItem(item) {
	if (item?.type === "arma") return "arma";
	const tipo = item?.system?.tipo;
	return { leve: "armaduraLeve", pesada: "armaduraPesada", escudo: "escudo", esoterico: "esoterico" }[tipo] ?? null;
}

/** Item mágico específico (compêndio de itens mágicos ou acessório): preço da tabela, sem encantos. */
export function ehEspecificoPelaOrigem(item) {
	const uuid = item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId ?? "";
	return /equipamentos-magicos/.test(uuid) || item?.system?.tipo === "acessorio";
}

/* -------------------------------------------- listas */

/** Melhorias, materiais e encantos de um item a partir dos efeitos copiados para ele (ligados ou não). */
export function upgradesDoItem(item) {
	const lista = (tipo) => (item?.effects ?? []).filter((e) => e.system?.upgrade?.type === tipo).map((e) => ({ nome: e.name, chave: normal(e.name), uuid: e._stats?.compendiumSource ?? null }));
	return { melhorias: lista("improvement"), materiais: lista("material"), encantos: lista("enchantment") };
}

/** As mesmas listas a partir das listas de uuids do campo system.upgrades. */
function upgradesDasListas(listas) {
	const catalogo = new Map((CONFIG.upgradeEffects ?? []).map((e) => [e.uuid, e]));
	const ler = (uuids) =>
		[...(uuids ?? [])].map((uuid) => {
			const e = catalogo.get(uuid);
			return { nome: e?.name ?? uuid, chave: normal(e?.name ?? ""), uuid };
		});
	return { melhorias: ler(listas.improvement), materiais: ler(listas.material), encantos: ler(listas.enchantment) };
}

const temChave = (lista, chave) => lista.some((x) => x.chave === chave);

/** Número de melhorias: material especial conta como uma (com ou sem a melhoria "Material Especial" marcada). */
export function contarMelhorias(u) {
	const semMarcador = u.melhorias.filter((m) => m.chave !== "material especial").length;
	const marcador = temChave(u.melhorias, "material especial") ? 1 : 0;
	return semMarcador + Math.max(u.materiais.length, marcador);
}

/** Número de encantos: os quatro "duplos" contam dois, com o pré-requisito dentro. */
export function contarEncantos(u) {
	const chaves = u.encantos.map((e) => e.chave);
	const absorvidos = new Set(chaves.filter((c) => DOIS_ENCANTOS[c]).map((c) => DOIS_ENCANTOS[c]));
	return chaves.reduce((n, c) => n + (DOIS_ENCANTOS[c] ? 2 : absorvidos.has(c) ? 0 : 1), 0);
}

export function precoDoMaterial(u, classe) {
	return u.materiais.reduce((s, m) => s + (MATERIAIS[m.chave]?.[classe] ?? 0), 0);
}

/** Quanto as melhorias, o material e os encantos somam ao preço do item. */
export function extrasDoPreco(u, item) {
	const n = Math.min(4, contarMelhorias(u));
	const ne = ehEspecificoPelaOrigem(item) ? 0 : Math.min(3, contarEncantos(u));
	return MELHORIA_PRECO[n] + precoDoMaterial(u, classeDoItem(item)) + ENCANTO_PRECO[ne];
}

/** Preço do item sem melhorias, material e encantos (o que a fabricação toma como base). */
export function precoSemMelhorias(item) {
	const guardado = Number(item?.flags?.[MODULE_ID]?.precoBase);
	if (Number.isFinite(guardado)) return guardado;
	const preco = Number(item?.system?.preco) || 0;
	const extras = extrasDoPreco(upgradesDoItem(item), item);
	// Preço que nunca recebeu as melhorias (o sistema não somava): fica como base.
	return extras && preco >= extras ? preco - extras : preco;
}

/* -------------------------------------------- limites */

/** O que impede a lista de melhorias deste item, pelo livro. @returns {string[]} */
export function problemasDasMelhorias(item, u) {
	const erros = [];
	const n = contarMelhorias(u);
	if (n > 4) erros.push(`no máximo quatro melhorias (material especial conta como uma); ficaria com ${n}`);
	// Prata é banho (Ameaças de Arton p. 400): pode ir junto com outro material, cada um contando como melhoria.
	if (u.materiais.filter((m) => m.chave !== "prata").length > 1) erros.push("só um material especial por item (a prata, que é banho, pode ir junto de outro)");
	const tem = (c) => temChave(u.melhorias, c);
	if (tem("pungente") && !tem("certeira")) erros.push("Pungente exige Certeira");
	if (tem("atroz") && !tem("cruel")) erros.push("Atroz exige Cruel");
	if (tem("sob medida") && !tem("ajustada")) erros.push("Sob Medida exige Ajustada");
	if (tem("harmonizada") && n < 2) erros.push("Harmonizada exige outra melhoria");
	if (tem("precisa") && tem("macica")) erros.push("uma arma não pode ser precisa e maciça");
	if (tem("reforcada") && tem("delicada")) erros.push("um item não pode ser reforçado e delicado");
	if ((tem("delicada") || tem("selada")) && item.type === "equipamento" && item.system?.tipo !== "pesada") erros.push("Delicada e Selada só em armadura pesada");
	if (tem("mira telescopica") && item.type === "arma" && (item.system?.proposito !== "disparo" || /funda/i.test(item.name ?? ""))) erros.push("Mira Telescópica só em arma de disparo (exceto fundas)");
	const ne = contarEncantos(u);
	if (u.encantos.length && ehEspecificoPelaOrigem(item)) erros.push("itens específicos não recebem encantos");
	if (ne > 3) erros.push(`no máximo três encantos; ficaria com ${ne} (Energética, Magnífica, Lancinante e Guardião contam dois)`);
	const encanto = (c) => temChave(u.encantos, c);
	for (const [duplo, requisito] of Object.entries(DOIS_ENCANTOS)) {
		if (encanto(duplo) && !encanto(requisito)) {
			const nome = u.encantos.find((e) => e.chave === duplo)?.nome ?? duplo;
			erros.push(`${nome} exige ${requisito === "formidavel" ? "Formidável" : requisito === "dilacerante" ? "Dilacerante" : "Defensor"}`);
		}
	}
	return erros;
}

const CATEGORIAS = ["improvement", "material", "enchantment"];

function listasDepois(item, changes) {
	const fonte = item._source?.system?.upgrades ?? {};
	const listas = {};
	let mudou = false;
	for (const tipo of CATEGORIAS) {
		const nova = foundry.utils.getProperty(changes, `system.upgrades.${tipo}`);
		listas[tipo] = [...(nova ?? fonte[tipo] ?? [])];
		if (nova !== undefined) mudou = true;
	}
	return mudou ? listas : null;
}

function listasAntes(item) {
	const fonte = item._source?.system?.upgrades ?? {};
	return Object.fromEntries(CATEGORIAS.map((t) => [t, [...(fonte[t] ?? [])]]));
}

const acrescentou = (antes, depois) => CATEGORIAS.some((t) => depois[t].some((uuid) => !antes[t].includes(uuid)));

/* -------------------------------------------- espaço, alcance, custo */

/** Espaços que Discreto e mitral tiram do item (mínimo 1). */
export function espacosDoItem(item) {
	const espacos = Number(item?.system?.espacos) || 0;
	if (espacos <= 1) return espacos;
	const u = upgradesDoItem(item);
	const menos = (temChave(u.melhorias, "discreto") ? 1 : 0) + (temChave(u.materiais, "mitral") ? 1 : 0);
	return menos ? Math.max(1, espacos - menos) : espacos;
}

const PROXIMO_ALCANCE = { short: "medium", medium: "long" };
/** Alcance da arma com Mira Telescópica. */
export function alcanceDaArma(item) {
	const alcance = item?.system?.alcance;
	if (item?.type !== "arma" || !PROXIMO_ALCANCE[alcance]) return alcance;
	return temChave(upgradesDoItem(item).melhorias, "mira telescopica") ? PROXIMO_ALCANCE[alcance] : alcance;
}

export const temMelhoria = (item, chave) => {
	const u = upgradesDoItem(item);
	return temChave(u.melhorias, chave) || temChave(u.materiais, chave) || temChave(u.encantos, chave);
};

const ehDaMelhoria = (ef, chave) => ef?.system?.upgrade?.type && normal(ef.name) === chave;

/** Na janela de uso de uma arma Harmonizada: o –1 PM só conta com habilidade de 2 PM ou mais marcada. */
function prepararHarmonizada(app, root) {
	const item = app?.item;
	if (!root || item?.type !== "arma" || !item.actor) return;
	const efeitos = item.applicableOnUseEffects ?? [];
	const harmonizada = efeitos.find((ef) => ehDaMelhoria(ef, "harmonizada"));
	if (!harmonizada) return;
	const marca = root.querySelector(`input[name='aprs.${harmonizada.id}.aplica']`);
	const custo = root.querySelector(`input[name='aprs.${harmonizada.id}.custo']`);
	if (!marca || !custo) return;
	const original = custo.value;
	const qtd = (input) => (input.type === "checkbox" ? (input.checked ? 1 : 0) : Number(input.value) || 0);
	const escolhas = () =>
		[...root.querySelectorAll("input[name$='.aplica']")]
			.map((input) => ({ effect: efeitos.find((ef) => ef.id === input.name.split(".")[1]), qty: input.disabled ? 0 : qtd(input) }))
			.filter((e) => e.effect && e.qty > 0);
	const acertar = () => {
		const outras = escolhas().filter((e) => e.effect !== harmonizada);
		const outraReducao = (Number(item.actor.system?.modificadores?.custoPM) || 0) < 0;
		const vale = !outraReducao && outras.some((e) => (Number(e.effect.system?.abilityUse?.custo) || 0) >= 2);
		custo.value = vale ? original : "0";
		const li = marca.closest("li");
		if (li) li.dataset.tooltip = vale ? "" : "Só reduz uma habilidade de 2 PM ou mais, e não soma com outra redução de custo.";
		return { marcada: qtd(marca) > 0, vale, outras };
	};
	const total = () => {
		const { marcada, vale, outras } = acertar();
		const campo = root.querySelector(".total-cost .cost");
		if (campo && marcada && !vale) campo.value = calcularCusto(item, outras).total;
	};
	// O sistema e as outras correções recalculam o total por app._onInputChange; o acerto vem depois deles.
	const recalcular = app._onInputChange;
	app._onInputChange = function (...args) {
		const r = recalcular.apply(this, args);
		total();
		return r;
	};
	for (const botao of (root.closest(".app") ?? root).querySelectorAll("button[data-button]")) botao.addEventListener("click", acertar, { capture: true });
	total();
}

export default {
	id: "melhoriasItens",
	name: "Melhorias e materiais: preço, espaço e efeitos",
	hint: "O preço do item acompanha as melhorias, o material e os encantos (Tabelas 3-7, 3-9 e 8-7). Discreto e mitral tiram 1 espaço; Madeira Tollon tira 1 PM das habilidades usadas no ataque (sem acumular com outras reduções nem passar de 1 PM); Mira Telescópica aumenta o alcance; Equilibrada vale só nas manobras. JdA p. 164–167 e 334.",
	init() {
		// Preço: guarda o preço sem melhorias e refaz a conta quando as listas mudam. Preço escrito à mão vira a base nova.
		Hooks.on("preUpdateItem", (item, changes) => {
			try {
				if (!foundry.utils.hasProperty(item._source, "system.upgrades") || item.type === "consumivel") return;
				const depois = listasDepois(item, changes);
				const precoNovo = foundry.utils.getProperty(changes, "system.preco");
				if (!depois && precoNovo === undefined) return;
				const flag = item.flags?.[MODULE_ID]?.precoBase;
				const uDepois = depois ? upgradesDasListas(depois) : upgradesDoItem(item);
				if (precoNovo !== undefined) {
					if (!depois && flag === undefined) return;
					const base = Math.max(0, Number(precoNovo) - extrasDoPreco(uDepois, item));
					foundry.utils.setProperty(changes, `flags.${MODULE_ID}.precoBase`, base);
					return;
				}
				let base = Number(flag);
				if (!Number.isFinite(base)) {
					const preco = Number(item._source.system?.preco) || 0;
					const extrasAntes = extrasDoPreco(upgradesDasListas(listasAntes(item)), item);
					base = extrasAntes && preco >= extrasAntes ? preco - extrasAntes : preco;
				}
				const preco = base + extrasDoPreco(uDepois, item);
				foundry.utils.setProperty(changes, "system.preco", preco);
				foundry.utils.setProperty(changes, `flags.${MODULE_ID}.precoBase`, base);
			} catch (error) {
				warn("Falha ao refazer o preço do item.", error);
			}
		});
		// Espaço: o total da carga conta Discreto e mitral sem gravar no item (a ficha do item segue com o valor de fábrica).
		for (const tipo of Object.keys(CONFIG.Actor.dataModels ?? {})) {
			if (typeof CONFIG.Actor.dataModels[tipo]?.prototype?.prepareDerivedData !== "function") continue;
			wrap(`CONFIG.Actor.dataModels.${tipo}.prototype.prepareDerivedData`, function (wrapped, ...args) {
				const trocados = [];
				try {
					for (const item of this.parent?.items ?? []) {
						if (!item.effects?.size) continue;
						const novo = espacosDoItem(item);
						if (novo !== item.system?.espacos) {
							trocados.push([item, item.system.espacos]);
							item.system.espacos = novo;
						}
					}
				} catch (error) {
					warn("Falha ao contar o espaço das melhorias.", error);
				}
				try {
					return wrapped(...args);
				} finally {
					for (const [item, valor] of trocados) item.system.espacos = valor;
				}
			});
		}
		// Madeira Tollon: cada habilidade de PM usada no ataque custa –1 (mínimo 1). Harmonizada não soma com ela.
		// Equilibrada sai da lista de opções do ataque: o +2 entra na Manobra (abaixo).
		const comManobra = () => game.settings.get(MODULE_ID, "testes") !== false;
		wrap("CONFIG.Item.documentClass.prototype._allApplicableOnUseEffects", function (wrapped, ...args) {
			let lista = wrapped(...args);
			if (this.type !== "arma" || !this.actor) return lista;
			try {
				if (comManobra()) lista = lista.filter((ef) => !(ehDaMelhoria(ef, "equilibrada") && ef.parent === this));
				const tollon = this.effects.some((e) => ehDaMelhoria(e, "madeira tollon"));
				if (!tollon) return lista;
				const outraReducao = (Number(this.actor.system?.modificadores?.custoPM) || 0) < 0;
				return lista
					.filter((ef) => !ehDaMelhoria(ef, "harmonizada") && !ehDaMelhoria(ef, "madeira tollon"))
					.map((ef) => {
						const custo = Number(ef.system?.abilityUse?.custo);
						if (outraReducao || !Number.isFinite(custo) || custo < 2) return ef;
						const copia = ef.clone({ "system.abilityUse.custo": custo - 1 }, { keepId: true });
						copia._t20cTollon = true;
						return copia;
					});
			} catch (error) {
				warn("Falha ao aplicar as melhorias no ataque.", error);
				return lista;
			}
		});
		wrap("CONFIG.Item.documentClass.prototype.getAttackToHit", function (wrapped, ...args) {
			const resultado = wrapped(...args);
			try {
				if (this._t20cManobra && Array.isArray(resultado?.parts) && this.effects?.some((e) => ehDaMelhoria(e, "equilibrada"))) resultado.parts.push("2");
			} catch (error) {
				warn("Falha ao somar a Equilibrada.", error);
			}
			return resultado;
		});
		// Harmonizada (opção –1 PM): só vale se alguma habilidade marcada custa 2 PM ou mais, e não soma com outra
		// redução. Acertado na janela de uso, antes de o sistema somar o custo e decidir se cobra PM.
		Hooks.on("renderAbilityUseDialog", (app, html) => {
			try {
				prepararHarmonizada(app, html instanceof HTMLElement ? html : html?.[0]);
			} catch (error) {
				warn("Falha ao conferir a Harmonizada.", error);
			}
		});
	}
};

/** Limites do livro para melhorias e encantos, conferidos ao acrescentar. */
export const limitesMelhorias = {
	id: "limitesMelhorias",
	name: "Melhorias: limites e pré-requisitos",
	hint: "Ao pôr melhoria, material ou encanto num item: até quatro melhorias, um material, três encantos; Pungente exige Certeira, Atroz exige Cruel, Sob Medida exige Ajustada, Harmonizada exige outra melhoria; nada de precisa com maciça ou reforçada com delicada; específicos não recebem encantos. JdA p. 164–167 e 334.",
	init() {
		Hooks.on("preUpdateItem", (item, changes) => {
			try {
				const depois = listasDepois(item, changes);
				if (!depois || !acrescentou(listasAntes(item), depois)) return;
				const erros = problemasDasMelhorias(item, upgradesDasListas(depois));
				if (!erros.length) return;
				ui.notifications.warn(`${item.name}: ${erros.join("; ")}.`);
				setTimeout(() => item.sheet?.rendered && item.sheet.render(), 50);
				return false;
			} catch (error) {
				warn("Falha ao conferir as melhorias.", error);
			}
		});
	}
};
