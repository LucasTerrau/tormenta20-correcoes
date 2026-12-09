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
 * - Preço: Tabela 3-7 pelo total de melhorias, Tabela 3-9 pelo material, Tabela 8-7 pelos encantos.
 * - CD de fabricação: +5 por melhoria, +10/15/20 por encantos.
 */

export const MELHORIA_PRECO = [0, 300, 3000, 9000, 18000];
export const ENCANTO_PRECO = [0, 18000, 36000, 72000];
export const ENCANTO_CD = [0, 10, 15, 20];
export const MAX_MELHORIAS = 4;
export const MAX_ENCANTOS = 3;

/** Preço adicional dos materiais (Tabela 3-9; casco de monstro, lanajuste e prata: Ameaças de Arton). */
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

/** Melhorias que exigem outra. */
export const PRE_REQUISITOS = {
	pungente: ["certeira", "Certeira"],
	atroz: ["cruel", "Cruel"],
	"sob medida": ["ajustada", "Ajustada"]
};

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
	for (const [chave, [requisito, nome]] of Object.entries(PRE_REQUISITOS)) {
		if (tem(chave)) {
			if (!tem(requisito)) erros.push(`${u.melhorias.find((m) => m.chave === chave).nome} exige ${nome}`);
		}
	}
	if (tem("harmonizada") && n < 2) erros.push("Harmonizada exige outra melhoria");
	if (tem("precisa") && tem("macica")) erros.push("não pode ser precisa e maciça");
	if (tem("reforcada") && tem("delicada")) erros.push("não pode ser reforçada e delicada");
	if ((tem("delicada") || tem("selada")) && ctx?.tipo === "equipamento" && ctx.subtipo !== "pesada")
		erros.push("Delicada e Selada só em armadura pesada");
	if (tem("mira telescopica") && ctx?.tipo === "arma" && (ctx.proposito !== "disparo" || /funda/i.test(ctx.nome ?? "")))
		erros.push("Mira Telescópica só em arma de disparo (exceto fundas)");
	const ne = contarEncantos(u);
	if (u.encantos.length && ctx?.especifico) erros.push("itens específicos não recebem encantos");
	if (ne > MAX_ENCANTOS) erros.push(`no máximo três encantos; ficaria com ${ne}`);
	for (const e of u.encantos) {
		const requisito = DOIS_ENCANTOS[e.chave];
		if (requisito && !temChave(u.encantos, requisito)) erros.push(`${e.nome} exige ${NOME_DO_REQUISITO[requisito]}`);
	}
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
 * Tira o que perdeu o pré-requisito (Pungente sem Certeira, Energética sem Formidável, Harmonizada sozinha).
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
				if (req && !tem("melhorias", req[0])) return true;
				if (a.chave === "harmonizada" && contarMelhorias(atual) < 2) return true;
			}
			if (lista === "encantos") {
				const req = DOIS_ENCANTOS[a.chave];
				if (req && !tem("encantos", req)) return true;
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

/** Quanto os aprimoramentos somam à CD de fabricação. */
export function cdDosAprimoramentos(u) {
	const n = Math.min(MAX_MELHORIAS, contarMelhorias(u));
	const ne = Math.min(MAX_ENCANTOS, contarEncantos(u));
	return { melhorias: 5 * n, encantos: ENCANTO_CD[ne], total: 5 * n + ENCANTO_CD[ne] };
}
