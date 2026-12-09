/**
 * Melhorias, materiais especiais e encantos de itens (Tormenta20 JdA p. 164–167 e 333–339; Dúvidas Frequentes v1.2).
 * Arquivo puro, sem o Foundry: a ficha usa estas funções para montar as vagas e desabilitar o que não vale. Os
 * aprimoramentos são reconhecidos pelo nome normalizado.
 * Cópia de module/rules/melhorias.mjs do fork do sistema (testes em fork/testes/melhorias.test.mjs de lá). Mudou uma,
 * mude a outra.
 *
 * - Até quatro melhorias, cada uma uma vez. O material especial conta como uma melhoria; só um material por item.
 * - Pungente exige Certeira, Atroz exige Cruel, Sob Medida exige Ajustada, Harmonizada exige outra melhoria.
 * - Não pode ser precisa e maciça, nem reforçada e delicada. Delicada e Selada só em armadura pesada.
 *   Mira Telescópica só em arma de disparo, exceto fundas.
 * - Até três encantos. Energética e Magnífica exigem Formidável, Lancinante exige Dilacerante, Guardião exige
 *   Defensor; esses quatro contam como dois, com o pré-requisito incluído.
 * - Itens mágicos específicos não recebem encantos.
 * - Outros livros: Heróis de Arton (melhorias p. 239–240, encantos p. 256–262), Ameaças de Arton (melhorias e
 *   materiais p. 399–401), Deuses de Arton (melhorias p. 54), couro de dragão (JdA p. 312) e metal arco-íris (Fim
 *   dos Tempos p. 70). Os encantos com pré-requisito desses livros contam um cada, com o pré-requisito à parte.
 *   Materiais raros não se compram: o item exige peças (uma; três em armadura pesada).
 * - Preço: Tabela 3-7 pelo total de melhorias, Tabela 3-9 pelo material, Tabela 8-7 pelos encantos.
 * - CD de fabricação: +5 por melhoria, +10/15/20 por encantos.
 */

export const MELHORIA_PRECO = [0, 300, 3000, 9000, 18000];
export const ENCANTO_PRECO = [0, 18000, 36000, 72000];
export const ENCANTO_CD = [0, 10, 15, 20];
export const MAX_MELHORIAS = 4;
export const MAX_ENCANTOS = 3;

/** Peças de material raro: uma para arma, armadura leve, escudo e esotérico; três para armadura pesada. */
const PECAS = { arma: 1, armaduraLeve: 1, armaduraPesada: 3, escudo: 1, esoterico: 1 };

/**
 * Preço adicional dos materiais (Tabela 3-9; casco de monstro, lanajuste e prata: Ameaças de Arton p. 400). Os raros
 * (couro de dragão, JdA p. 312; os de Ameaças de Arton p. 399–401; metal arco-íris, Fim dos Tempos p. 70) não têm
 * preço: o item exige peças do material, tiradas da criatura.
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
	prata: { arma: 600, armaduraLeve: 1500, armaduraPesada: 3000, escudo: 1500, esoterico: 400 },
	"couro de dragao": { raro: true, pecas: PECAS },
	"couraca de kaiju": { raro: true, pecas: PECAS },
	"couro de bulette": { raro: true, pecas: PECAS },
	"cristal de sol": { raro: true, pecas: { ...PECAS, armaduraPesada: 1 } },
	"pena de kraken": { raro: true, pecas: PECAS },
	"quitina razza": { raro: true, pecas: PECAS },
	"metal arco-iris": { raro: true }
};

/** Melhoria que só marca "tem material especial"; o material escolhido já faz esse papel. */
export const MARCADOR_MATERIAL = "material especial";

/** Encantos que contam como dois, com o pré-requisito incluído. */
export const DOIS_ENCANTOS = {
	energetica: "formidavel",
	magnifica: "formidavel",
	lancinante: "dilacerante",
	guardiao: "defensor"
};
const NOME_DO_REQUISITO = { formidavel: "Formidável", dilacerante: "Dilacerante", defensor: "Defensor" };

/** Melhorias que exigem outra (basta uma das chaves). */
export const PRE_REQUISITOS = {
	pungente: [["certeira"], "Certeira"],
	atroz: [["cruel"], "Cruel"],
	"sob medida": [["ajustada"], "Ajustada"],
	penetrante: [["cruel"], "Cruel"],
	farpada: [["cruel"], "Cruel"],
	balistico: [["reforcada"], "Reforçada"],
	deslumbrante: [["banhado a ouro", "cravejado de gemas"], "Banhado a Ouro ou Cravejado de Gemas"],
	potencializador: [["canalizador"], "Canalizador"],
	devotado: [["inscrito"], "Inscrito"]
};

/** Pares que não podem estar juntos no mesmo item. */
const INCOMPATIVEIS = [
	["melhorias", "precisa", "macica", "não pode ser precisa e maciça"],
	["melhorias", "reforcada", "delicada", "não pode ser reforçada e delicada"],
	["melhorias", "brasonado", "discreto", "não pode ser brasonado e discreto"],
	["encantos", "khalmyrita", "nimbico", "não pode ser khalmyrita e nímbico"],
	["encantos", "pulverizante", "contido", "não pode ser pulverizante e contido"]
];

/** Encantos de Heróis de Arton que exigem outro (contam um cada, com o pré-requisito à parte). */
export const ENCANTO_REQUISITOS = {
	cronal: ["formidavel", "Formidável"],
	manafaga: ["formidavel", "Formidável"],
	reflexiva: ["cristalina", "Cristalina"],
	sepulcral: ["tumular", "Tumular"],
	anulador: ["abascanto", "Abascanto"],
	estigio: ["abencoado", "Abençoado"]
};

/** Encantos de esotérico que exigem outro encanto qualquer no item. */
const OUTRO_ENCANTO = new Set(["implacavel", "majestoso", "pulverizante"]);

const corpoACorpo = (ctx) => /^corpo/.test(ctx?.proposito ?? "");
const temDano = (ctx, ...tipos) => !ctx?.danos?.length || tipos.some((t) => ctx.danos.includes(t));

export const normal = (t) =>
	String(t ?? "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/\s*\((arma|armadura|escudo|esoterico)\)\s*$/, "")
		.trim();

/**
 * @typedef {{nome: string, chave: string, uuid?: string}} Aprimoramento
 * @typedef {{melhorias: Aprimoramento[], materiais: Aprimoramento[], encantos: Aprimoramento[]}} Escolhas
 * @typedef {object} Contexto        o item, só no que as regras olham
 * @property {string} tipo            tipo do item (arma, equipamento, consumivel)
 * @property {string} [subtipo]       system.tipo (leve, pesada, escudo, esoterico...)
 * @property {string} [proposito]     system.proposito da arma (corpo, disparo, arremesso)
 * @property {string} [nome]
 * @property {boolean} [especifico]   item mágico específico
 * @property {string[]} [danos]       tipos de dano da arma (corte, impacto…); vazio quando não se sabe
 * @property {string} [proficiencia]  system.proficiencia da arma (fogo para armas de fogo)
 * @property {boolean} [fabricando]   o item está sendo fabricado (Usado não se fabrica)
 */

export const aprimoramento = (nome, uuid) => ({ nome, chave: normal(nome), uuid });
const temChave = (lista, chave) => lista.some((x) => x.chave === chave);

/** Classe do item na Tabela 3-9. */
export function classeDoItem(ctx) {
	if (ctx?.tipo === "arma") return "arma";
	return (
		{ leve: "armaduraLeve", pesada: "armaduraPesada", escudo: "escudo", esoterico: "esoterico" }[ctx?.subtipo] ?? null
	);
}

/** Tipos de aprimoramento que o item aceita (os mesmos de upgrade.itemType nos efeitos). */
export function tiposDoItem(ctx) {
	if (ctx?.tipo === "arma") return ["weapon"];
	if (ctx?.tipo === "consumivel") return ctx.subtipo === "ammo" ? ["weapon"] : [];
	return (
		{
			leve: ["armor"],
			pesada: ["armor"],
			escudo: ["shield"],
			esoterico: ["esoteric"],
			ferramenta: ["tool"],
			traje: ["clothing"],
			acessorio: ["accessory"]
		}[ctx?.subtipo] ?? []
	);
}

/** Número de melhorias: material conta como uma (com ou sem o marcador "Material Especial"). */
export function contarMelhorias(u) {
	const semMarcador = u.melhorias.filter((m) => m.chave !== MARCADOR_MATERIAL).length;
	const marcador = temChave(u.melhorias, MARCADOR_MATERIAL) ? 1 : 0;
	return semMarcador + Math.max(u.materiais.length, marcador);
}

/** Número de encantos: os quatro duplos contam dois, com o pré-requisito incluído. */
export function contarEncantos(u) {
	const chaves = u.encantos.map((e) => e.chave);
	const absorvidos = new Set(chaves.filter((c) => DOIS_ENCANTOS[c]).map((c) => DOIS_ENCANTOS[c]));
	return chaves.reduce((n, c) => n + (DOIS_ENCANTOS[c] ? 2 : absorvidos.has(c) ? 0 : 1), 0);
}

/** Como um encanto entra na conta: 2 (duplo), 0 (incluído num duplo) ou 1. */
export function pesoDoEncanto(u, chave) {
	if (DOIS_ENCANTOS[chave]) return { peso: 2 };
	const duplo = u.encantos.find((e) => DOIS_ENCANTOS[e.chave] === chave);
	return duplo ? { peso: 0, incluidoEm: duplo.nome } : { peso: 1 };
}

/** O que está errado nas escolhas, pelo livro. @returns {string[]} */
export function problemas(ctx, u) {
	const erros = [];
	const n = contarMelhorias(u);
	if (n > MAX_MELHORIAS) erros.push(`no máximo quatro melhorias (o material conta como uma); ficaria com ${n}`);
	if (u.materiais.filter((m) => m.chave !== "prata").length > 1) erros.push("só um material especial por item");
	const tem = (c) => temChave(u.melhorias, c);
	for (const [chave, [requisitos, nome]] of Object.entries(PRE_REQUISITOS)) {
		if (tem(chave) && !requisitos.some(tem))
			erros.push(`${u.melhorias.find((m) => m.chave === chave).nome} exige ${nome}`);
	}
	if (tem("harmonizada") && n < 2) erros.push("Harmonizada exige outra melhoria");
	for (const [lista, a, b, motivo] of INCOMPATIVEIS) {
		if (temChave(u[lista], a) && temChave(u[lista], b)) erros.push(motivo);
	}
	if ((tem("delicada") || tem("selada")) && ctx?.tipo === "equipamento" && ctx.subtipo !== "pesada")
		erros.push("Delicada e Selada só em armadura pesada");
	if (tem("mira telescopica") && ctx?.tipo === "arma" && (ctx.proposito !== "disparo" || /funda/i.test(ctx.nome ?? "")))
		erros.push("Mira Telescópica só em arma de disparo (exceto fundas)");
	if (tem("guarda") && !(ctx?.tipo === "arma" && corpoACorpo(ctx))) erros.push("Guarda só em arma corpo a corpo");
	if (tem("farpada") && ctx?.tipo === "arma" && !temDano(ctx, "corte", "perfuracao"))
		erros.push("Farpada só em arma de corte ou perfuração");
	if (
		tem("pressurizada")
		&& ctx?.tipo === "arma"
		&& ctx.proficiencia !== "fogo"
		&& !(corpoACorpo(ctx) && temDano(ctx, "impacto"))
	)
		erros.push("Pressurizada só em arma corpo a corpo de impacto ou arma de fogo");
	for (const [chave, nome] of [
		["fosforo", "Fósforo"],
		["incendiaria", "Incendiária"]
	]) {
		if (tem(chave) && ctx?.tipo && ctx.tipo !== "consumivel") erros.push(`${nome} só em munição`);
	}
	if (tem("usado") && ctx?.fabricando) erros.push("Usado não se fabrica, só vem em item comprado de segunda mão");
	if (temChave(u.materiais, "cristal de sol") && ctx?.tipo === "arma" && !temDano(ctx, "corte", "perfuracao"))
		erros.push("Cristal de Sol só em arma de corte ou perfuração");
	const ne = contarEncantos(u);
	if (u.encantos.length && ctx?.especifico) erros.push("itens específicos não recebem encantos");
	if (ne > MAX_ENCANTOS) erros.push(`no máximo três encantos; ficaria com ${ne}`);
	for (const e of u.encantos) {
		const requisito = DOIS_ENCANTOS[e.chave];
		if (requisito && !temChave(u.encantos, requisito)) erros.push(`${e.nome} exige ${NOME_DO_REQUISITO[requisito]}`);
		const outro = ENCANTO_REQUISITOS[e.chave];
		if (outro && !temChave(u.encantos, outro[0])) erros.push(`${e.nome} exige ${outro[1]}`);
		if (OUTRO_ENCANTO.has(e.chave) && u.encantos.length < 2) erros.push(`${e.nome} exige outro encanto`);
	}
	if (temChave(u.encantos, "crescente") && ctx?.tipo === "arma" && !corpoACorpo(ctx))
		erros.push("Crescente só em arma corpo a corpo");
	return erros;
}

const LISTA = { improvement: "melhorias", material: "materiais", enchantment: "encantos" };

/** As escolhas com a vaga `indice` da categoria trocada por `novo` (ou esvaziada, com novo = null). */
export function comVaga(u, categoria, indice, novo) {
	const chave = LISTA[categoria];
	const lista = [...u[chave]];
	if (indice < lista.length) {
		if (novo) lista[indice] = novo;
		else lista.splice(indice, 1);
	} else if (novo) lista.push(novo);
	return { ...u, [chave]: lista };
}

/**
 * Opções de uma vaga: as que criam um problema novo saem desabilitadas, com o motivo.
 * @param {Contexto} ctx
 * @param {Escolhas} u
 * @param {string} categoria                    improvement, material ou enchantment
 * @param {number} indice                        posição da vaga na lista da categoria
 * @param {{nome: string, uuid: string, grupo?: string}[]} catalogo   aprimoramentos dessa categoria que o item aceita
 * @returns {{value: string, label: string, group?: string, disabled: boolean, motivo?: string}[]}
 */
export function opcoesDaVaga(ctx, u, categoria, indice, catalogo) {
	const chave = LISTA[categoria];
	const atual = u[chave][indice];
	const semVaga = comVaga(u, categoria, indice, null);
	const antes = new Set(problemas(ctx, semVaga));
	const usados = new Set(semVaga[chave].map((a) => a.chave));
	const opcoes = [];
	for (const item of catalogo) {
		const candidato = aprimoramento(item.nome, item.uuid);
		const ehAtual = atual && (atual.uuid ? atual.uuid === item.uuid : atual.chave === candidato.chave);
		if (!ehAtual && categoria === "improvement" && candidato.chave === MARCADOR_MATERIAL) continue;
		if (!ehAtual && usados.has(candidato.chave)) continue;
		const novos = problemas(ctx, comVaga(u, categoria, indice, candidato)).filter((p) => !antes.has(p));
		const disabled = !ehAtual && novos.length > 0;
		opcoes.push({
			value: item.uuid,
			label: disabled ? `${item.nome} (${novos[0]})` : item.nome,
			group: item.grupo,
			disabled,
			motivo: disabled ? novos[0] : undefined
		});
	}
	return opcoes;
}

/**
 * Tira o que perdeu o pré-requisito (Pungente sem Certeira, Energética sem Formidável, Harmonizada sozinha,
 * Majestoso sem outro encanto).
 * @returns {{escolhas: Escolhas, removidos: string[]}}
 */
export function podarDependentes(u) {
	const removidos = [];
	let atual = u;
	for (let volta = 0; volta < 4; volta++) {
		const tem = (lista, c) => temChave(atual[lista], c);
		const fora = (lista, a) => {
			if (lista === "melhorias") {
				const req = PRE_REQUISITOS[a.chave];
				if (req && !req[0].some((c) => tem("melhorias", c))) return true;
				if (a.chave === "harmonizada" && contarMelhorias(atual) < 2) return true;
			}
			if (lista === "encantos") {
				const req = DOIS_ENCANTOS[a.chave] ?? ENCANTO_REQUISITOS[a.chave]?.[0];
				if (req && !tem("encantos", req)) return true;
				if (OUTRO_ENCANTO.has(a.chave) && atual.encantos.length < 2) return true;
			}
			return false;
		};
		let mudou = false;
		const proximo = { ...atual };
		for (const lista of ["melhorias", "encantos"]) {
			proximo[lista] = atual[lista].filter((a) => {
				if (!fora(lista, a)) return true;
				removidos.push(a.nome);
				mudou = true;
				return false;
			});
		}
		atual = proximo;
		if (!mudou) break;
	}
	return { escolhas: atual, removidos };
}

/** Quanto os aprimoramentos somam ao preço do item. */
export function precoDosAprimoramentos(ctx, u) {
	const melhorias = MELHORIA_PRECO[Math.min(MAX_MELHORIAS, contarMelhorias(u))];
	const classe = classeDoItem(ctx);
	const material = u.materiais.reduce((s, m) => s + (MATERIAIS[m.chave]?.[classe] ?? 0), 0);
	const encantos = ctx?.especifico ? 0 : ENCANTO_PRECO[Math.min(MAX_ENCANTOS, contarEncantos(u))];
	return { melhorias, material, encantos, total: melhorias + material + encantos };
}

/**
 * Peças que os materiais raros do item exigem (eles não têm preço).
 * @returns {{nome: string, pecas: number|null}[]}   pecas null: o livro não diz quantas
 */
export function pecasDosMateriais(ctx, u) {
	const classe = classeDoItem(ctx);
	return u.materiais
		.filter((m) => MATERIAIS[m.chave]?.raro)
		.map((m) => ({ nome: m.nome, pecas: MATERIAIS[m.chave].pecas?.[classe] ?? null }));
}

/** Quanto os aprimoramentos somam à CD de fabricação. */
export function cdDosAprimoramentos(u) {
	const n = Math.min(MAX_MELHORIAS, contarMelhorias(u));
	const ne = Math.min(MAX_ENCANTOS, contarEncantos(u));
	return { melhorias: 5 * n, encantos: ENCANTO_CD[ne], total: 5 * n + ENCANTO_CD[ne] };
}
