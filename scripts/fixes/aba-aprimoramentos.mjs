import { MODULE_ID } from "../constants.mjs";
import {
	aprimoramento,
	cdDosAprimoramentos,
	contarEncantos,
	contarMelhorias,
	MARCADOR_MATERIAL,
	MAX_ENCANTOS,
	MAX_MELHORIAS,
	normal,
	opcoesDaVaga,
	pesoDoEncanto,
	podarDependentes,
	precoDosAprimoramentos,
	problemas,
	tiposDoItem
} from "../melhorias/regras.mjs";
import { warn, wrap } from "../util.mjs";
import { contextoDoItem } from "./melhorias.mjs";

/**
 * Aba Aprimoramentos da ficha de item, em vagas (como as runas do pf2e).
 * Bug de interface: a aba do sistema mostra cinco seletores múltiplos com as escolhas em etiquetas soltas, deixa
 * escolher combinações que o livro proíbe (o erro só vem depois), fica vazia nos itens do compêndio (o tipo de item
 * não vem marcado) e guarda um quadro "Deprecated" com um checkbox que não faz nada. Tamanho da arma fica escondido
 * nesse quadro. Na consumível que não é munição, a aba aparece no menu e abre vazia.
 * Correção: uma vaga por material, melhoria e encanto, com o que não vale desabilitado e o motivo no texto; o que
 * perde o pré-requisito sai junto; resumo de preço e CD de fabricação; Tamanho vai para Detalhes. Os dados continuam
 * os mesmos (listas de uuids em system.upgrades).
 * O fork do sistema faz o mesmo na ficha dele e marca esta correção como resolvida.
 */
const PARCIAL = "tormenta20.item-enhancements";
const TEMPLATE = `modules/${MODULE_ID}/templates/aba-aprimoramentos.hbs`;
const TEMPLATE_VAGA = `modules/${MODULE_ID}/templates/vaga-aprimoramento.hbs`;
const CATEGORIAS_COM_VAGAS = { improvement: "melhorias", material: "materiais", enchantment: "encantos" };

/** Tipos de aprimoramento aceitos: os marcados em Avançado ou, sem marcação, os do tipo do item. */
function tiposDe(item) {
	const marcados = [...(item.system.upgrades?.itemType ?? [])];
	return marcados.length ? marcados : tiposDoItem(contextoDoItem(item));
}

/** Nome de um aprimoramento pelo uuid: do catálogo ou do efeito já copiado para o item. */
function lerAprimoramentos(item, uuids) {
	const catalogo = new Map((CONFIG.upgradeEffects ?? []).map((e) => [e.uuid, e]));
	return [...(uuids ?? [])].map((uuid) => {
		const doCatalogo = catalogo.get(uuid);
		const doItem = item.effects.find((e) => e._stats?.compendiumSource === uuid);
		return {
			...aprimoramento(doCatalogo?.name ?? doItem?.name ?? uuid, uuid),
			conhecido: Boolean(doCatalogo),
			descricao: doCatalogo?.description
		};
	});
}

function escolhasDe(item) {
	const up = item.system.upgrades ?? {};
	return {
		melhorias: lerAprimoramentos(item, up.improvement),
		materiais: lerAprimoramentos(item, up.material),
		encantos: lerAprimoramentos(item, up.enchantment)
	};
}

/** Dados da aba: uma vaga por melhoria, material e encanto, com o que não vale desabilitado. */
export function prepararAprimoramentos(item) {
	if (!item.system.upgrades) return null;
	const ctx = contextoDoItem(item);
	const tipos = tiposDe(item);
	const u = escolhasDe(item);
	const catalogo = (categoria) =>
		(CONFIG.upgradeEffects ?? [])
			.filter((e) => e.type === categoria && tipos.some((t) => e.itemType?.has?.(t)))
			.map((e) => ({ nome: e.name, uuid: e.uuid }));

	const vaga = (categoria, indice, rotulo, lista, opcoesDaCategoria, bloqueada) => {
		const atual = lista[indice];
		const opcoes = bloqueada ? [] : opcoesDaVaga(ctx, u, categoria, indice, opcoesDaCategoria);
		if (atual && !opcoes.some((o) => o.value === atual.uuid)) {
			opcoes.unshift({ value: atual.uuid, label: atual.conhecido ? atual.nome : `${atual.nome} (fora do compêndio)` });
		}
		return {
			name: `aprimoramentos.${categoria}.${indice}`,
			rotulo,
			valor: atual?.uuid ?? "",
			opcoes,
			bloqueada,
			descricao: atual?.descricao
		};
	};
	// As preenchidas, uma livre e as seguintes bloqueadas: a ordem fica sem buracos.
	const vagas = (categoria, lista, total, rotulo, livres) => {
		const opcoesDaCategoria = catalogo(categoria);
		const resultado = [];
		for (let i = 0; i < Math.max(total, lista.length); i++) {
			const bloqueada = i > lista.length || (i === lista.length && !livres);
			resultado.push(vaga(categoria, i, rotulo(i), lista, opcoesDaCategoria, bloqueada));
		}
		return resultado;
	};

	const temMaterial = catalogo("material").length > 0 || u.materiais.length > 0;
	const temMelhorias = temMaterial || catalogo("improvement").length > 0 || u.melhorias.length > 0;
	const temEncantos = catalogo("enchantment").length > 0 || u.encantos.length > 0;
	const nMelhorias = contarMelhorias(u);
	const nEncantos = contarEncantos(u);
	const comMarcador = u.melhorias.some((m) => m.chave === MARCADOR_MATERIAL);

	// Prata é revestimento e combina com outro material (Ameaças de Arton p. 400): com um material já posto, abre uma
	// segunda vaga se o item aceita prata.
	const aceitaPrata = catalogo("material").some((m) => normal(m.nome) === "prata");
	const totalDeMateriais = u.materiais.length && aceitaPrata ? 2 : 1;
	const materiais = temMaterial
		? vagas("material", u.materiais, totalDeMateriais, (i) => (i ? "Segundo material (prata)" : "Material especial"), nMelhorias < MAX_MELHORIAS)
		: [];
	const vagasDeMelhoria = MAX_MELHORIAS - u.materiais.length + (u.materiais.length && comMarcador ? 1 : 0);
	const melhorias = vagas("improvement", u.melhorias, vagasDeMelhoria, (i) => `Melhoria ${i + 1}`, nMelhorias < MAX_MELHORIAS);
	const encantos = temEncantos
		? vagas("enchantment", u.encantos, MAX_ENCANTOS, (i) => `Encanto ${i + 1}`, nEncantos < MAX_ENCANTOS && !ctx.especifico)
		: [];
	for (const [i, v] of encantos.entries()) {
		const e = u.encantos[i];
		if (!e) continue;
		const { peso, incluidoEm } = pesoDoEncanto(u, e.chave);
		if (peso === 2) v.etiqueta = "conta 2";
		else if (peso === 0) v.etiqueta = `incluído em ${incluidoEm}`;
	}

	const preco = precoDosAprimoramentos(ctx, u);
	const cd = cdDosAprimoramentos(u);
	return {
		temMelhorias,
		temEncantos,
		especifico: ctx.especifico,
		materiais,
		melhorias,
		encantos,
		ocupadaPeloMaterial:
			u.materiais.length && !comMarcador
				? { rotulo: `Melhoria ${MAX_MELHORIAS}`, texto: `ocupada pelo material (${u.materiais.map((m) => m.nome).join(", ")})` }
				: null,
		contagem: { melhorias: nMelhorias, encantos: nEncantos },
		resumo: {
			preco: `Aprimoramentos: +T$ ${preco.total.toLocaleString("pt-BR")} no preço`,
			cd: `+${cd.total} na CD de fabricação`
		},
		problemas: problemas(ctx, u)
	};
}

/** Vagas do formulário (aprimoramentos.<categoria>.<i>) para as listas de system.upgrades. */
export function aplicarVagas(item, formData) {
	const vagas = formData.aprimoramentos;
	delete formData.aprimoramentos;
	const atual = escolhasDe(item);
	const listas = {};
	for (const [categoria, chave] of Object.entries(CATEGORIAS_COM_VAGAS)) {
		if (!vagas?.[categoria]) {
			listas[chave] = atual[chave];
			continue;
		}
		const uuids = Object.entries(vagas[categoria])
			.sort(([a], [b]) => Number(a) - Number(b))
			.map(([, uuid]) => uuid)
			.filter(Boolean);
		listas[chave] = lerAprimoramentos(item, [...new Set(uuids)]);
	}
	const { escolhas, removidos } = podarDependentes(listas);
	if (removidos.length) ui.notifications.info(`Saiu por ficar sem o pré-requisito: ${removidos.join(", ")}.`);
	formData.system ??= {};
	formData.system.upgrades ??= {};
	for (const [categoria, chave] of Object.entries(CATEGORIAS_COM_VAGAS)) {
		if (vagas?.[categoria] || removidos.length) formData.system.upgrades[categoria] = escolhas[chave].map((a) => a.uuid);
	}
	return formData;
}

/** Tamanho da arma (e da munição) na aba Detalhes, logo depois da empunhadura ou do tipo. */
function moverTamanho(app, root) {
	const item = app.item;
	const ehMunicao = item.type === "consumivel" && item.system.tipo === "ammo";
	if (item.type !== "arma" && !ehMunicao) return;
	const detalhes = root.querySelector(".tab.details");
	if (!detalhes || detalhes.querySelector("select[name='system.size']")) return;
	const depois = detalhes.querySelector("select[name='system.empunhadura']")?.closest(".form-group") ?? detalhes.querySelector("[name='system.tipo']")?.closest(".form-group");
	if (!depois) return;
	const grupo = document.createElement("div");
	grupo.className = "form-group";
	const rotulo = document.createElement("label");
	rotulo.textContent = game.i18n.localize("T20.Size");
	const campos = document.createElement("div");
	campos.className = "form-fields";
	const select = document.createElement("select");
	select.name = "system.size";
	for (const [valor, nome] of Object.entries(CONFIG.T20.weaponSizes ?? {})) {
		const op = new Option(game.i18n.localize(nome), valor, false, valor === item.system.size);
		select.append(op);
	}
	campos.append(select);
	grupo.append(rotulo, campos);
	depois.after(grupo);
}

export default {
	id: "abaAprimoramentos",
	name: "Aba Aprimoramentos em vagas",
	hint: "Na ficha de item, uma vaga por material, melhoria e encanto, com o que o livro não permite desabilitado e o motivo ao lado; tirar um pré-requisito tira quem dependia dele. Mostra quanto os aprimoramentos somam no preço e na CD de fabricação. Tamanho da arma vai para a aba Detalhes.",
	init() {
		const Ficha = tormenta20.applications.ItemSheetT20;
		let parcial = null;
		wrap("tormenta20.applications.ItemSheetT20.prototype.getData", async function (wrapped, ...args) {
			const dados = await wrapped(...args);
			try {
				// O sistema carrega os templates sem esperar: a troca do parcial é conferida antes de cada desenho.
				parcial ??= await foundry.applications.handlebars.getTemplate(TEMPLATE);
				if (Handlebars.partials[PARCIAL] !== parcial) Handlebars.registerPartial(PARCIAL, parcial);
				if (!Handlebars.partials["t20c.vaga-aprimoramento"]) {
					Handlebars.registerPartial("t20c.vaga-aprimoramento", await foundry.applications.handlebars.getTemplate(TEMPLATE_VAGA));
				}
				dados.aprimoramentos = prepararAprimoramentos(this.item);
				// Sem tipo marcado, as listas de Maldição e Inovação seguem o tipo do item.
				const tipos = tiposDe(this.item);
				for (const tipo of ["curse", "innovation"]) {
					if (!dados.upgrades) break;
					dados.upgrades[tipo] = (CONFIG.upgradeEffects ?? [])
						.filter((e) => e.type === tipo && tipos.some((t) => e.itemType?.has?.(t)))
						.map((e) => ({ value: e.uuid, label: e.name }));
				}
			} catch (error) {
				warn("Falha ao montar a aba Aprimoramentos.", error);
			}
			return dados;
		});
		wrap("tormenta20.applications.ItemSheetT20.prototype._getSubmitData", function (wrapped, ...args) {
			const plano = wrapped(...args);
			if (!Object.keys(plano).some((k) => k.startsWith("aprimoramentos."))) return plano;
			try {
				return foundry.utils.flattenObject(aplicarVagas(this.item, foundry.utils.expandObject(plano)));
			} catch (error) {
				warn("Falha ao gravar os aprimoramentos.", error);
				for (const k of Object.keys(plano)) if (k.startsWith("aprimoramentos.")) delete plano[k];
				return plano;
			}
		});
		Hooks.on(`render${Ficha.name}`, (app, html) => {
			const root = html instanceof HTMLElement ? html : html?.[0];
			if (!root || !app.item) return;
			try {
				moverTamanho(app, root);
				// Consumível que não é munição: o menu do sistema mostra a aba, que abre vazia.
				if (app.item.type === "consumivel" && app.item.system.tipo !== "ammo") root.querySelector(".sheet-tabs [data-tab='enhancements']")?.remove();
			} catch (error) {
				warn("Falha ao ajustar a ficha de item.", error);
			}
		});
	}
};
