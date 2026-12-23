import { MODULE_ID } from "../constants.mjs";
import { corrigirAtor, corrigirEfeito, corrigirItem } from "../migracao/dados.mjs";
import { corrigirEncantosDoItem } from "../migracao/encantos.mjs";
import { guardarCaixaMarcada } from "../migracao/legado.mjs";
import { assinatura, remendosDosSuplementos } from "../migracao/suplementos.mjs";
import { remendosDasClasses } from "../migracao/classes.mjs";
import { remendosDosItensDoLivro } from "../migracao/itens-magicos.mjs";
import { log, warn, wrap } from "../util.mjs";

/** Correções de tabela (suplementos, classes, itens do livro) que valem para um efeito de um item. */
const remendosDe = (item, ef) => [...remendosDosSuplementos(item, ef), ...remendosDasClasses(item, ef), ...remendosDosItensDoLivro(item, ef)];

/**
 * Item que vai ser gravado (do compêndio para a ficha, importação, cópia): os efeitos dele já trazem as correções
 * da tabela, então ganham a marca de cada uma. Com a marca, a tabela não volta a mexer no que o usuário mudar depois.
 * @returns {boolean} se marcou algo
 */
function marcarEfeitos(item) {
	let mudou = false;
	for (const ef of item?.effects ?? []) {
		for (const { chave, patch } of remendosDe(item, ef)) {
			const marcas = (((ef.flags ??= {})[MODULE_ID] ??= {}).remendos ??= {});
			const sig = assinatura(patch);
			if (marcas[chave] === sig) continue;
			marcas[chave] = sig;
			mudou = true;
		}
	}
	return mudou;
}

/**
 * Efeito de um item antigo (gravado antes da correção) que o usuário vai mudar: a correção estava só na memória.
 * Vai junto o que a correção mudou e a marca; o que o usuário está mudando agora prevalece.
 */
function gravarRemendos(effect, changes, options) {
	const item = effect.parent;
	if (item?.documentName !== "Item" || effect.pack) return;
	const fonte = effect._source;
	let gravou = false;
	for (const { chave, patch } of remendosDe(item._source, fonte)) {
		const sig = assinatura(patch);
		if (fonte.flags?.[MODULE_ID]?.remendos?.[chave] === sig) continue;
		for (const caminho of Object.keys(foundry.utils.flattenObject(patch))) {
			if (foundry.utils.hasProperty(changes, caminho)) continue;
			foundry.utils.setProperty(changes, caminho, foundry.utils.deepClone(foundry.utils.getProperty(fonte, caminho)));
		}
		// A correção que tira o "de uso" apaga a marca antiga do v13 (veja remendarEfeito): ela vai junto.
		if (patch?.system?.onuse === false && !foundry.utils.hasProperty(changes, "flags.tormenta20.onuse")) foundry.utils.setProperty(changes, "flags.tormenta20.onuse", false);
		foundry.utils.setProperty(changes, `flags.${MODULE_ID}.remendos.${chave}`, sig);
		gravou = true;
	}
	// Os valores corrigidos já estão na memória, iguais aos que vão: com a comparação normal o Foundry os tirava da
	// gravação e só a marca chegava ao banco (a correção sumia daquele efeito no F5 seguinte). Vai tudo, sem comparar.
	if (gravou && options) options.diff = false;
}

/**
 * Bug: dados quebrados nos compêndios do sistema, do Bestiário e dos Suplementos de Arton —
 * chaves com caminho antigo ou erro de digitação (o bônus nunca é aplicado), valores inválidos,
 * "substituir" que apaga outros bônus e efeitos de aprimoramento ligados por engano (valem sempre).
 * Correção: ajusta os dados ao carregar cada ator/item/efeito, em memória (nada é gravado nos
 * compêndios). Roda depois da conversão de efeitos antigos. Detalhes de cada regra em
 * scripts/migracao/dados.mjs.
 */
const stats = {};

/** Penalidade de armadura do próprio item (valor positivo), com as melhorias dele (Reforçada, Sob Medida, Mitral…). */
function penalidadeDoItem(item) {
	let penalidade = Math.abs(Number(item.system?.armadura?.penalidade) || 0);
	for (const ef of item.effects) {
		if (ef.disabled) continue;
		for (const c of ef.system.changes ?? []) {
			if (c.key === "system.attributes.defesa.pda" && c.type === "add") penalidade += Number(c.value) || 0;
		}
	}
	return Math.max(penalidade, 0);
}

function seguro(fn) {
	try {
		fn();
	} catch (error) {
		warn("Falha ao corrigir dados de compêndio; dados mantidos como estavam.", error);
	}
}

export default {
	id: "dadosCompendios",
	name: "Dados quebrados dos compêndios",
	hint: "Corrige, ao carregar, chaves de efeito com caminho antigo ou erro de digitação (ex.: Símbolo Sagrado do Bestiário, Folião, Luva de Falcoaria), valores inválidos e efeitos de aprimoramento que ficavam sempre ligados (ex.: Luz +5 PM, Fogo e Aço). Nada é gravado nos compêndios.",
	init() {
		wrap("CONFIG.Actor.documentClass.migrateData", function (wrapped, source, ...args) {
			seguro(() => corrigirAtor(source, stats));
			return wrapped(source, ...args);
		});
		wrap("CONFIG.Item.documentClass.migrateData", function (wrapped, source, ...args) {
			seguro(() => corrigirItem(source, stats));
			return wrapped(source, ...args);
		});
		wrap("CONFIG.ActiveEffect.documentClass.migrateData", function (wrapped, source, ...args) {
			seguro(() => corrigirEfeito(source, stats));
			return wrapped(source, ...args);
		});
		// Correções de tabela gravadas junto com o item: dali em diante, o que o usuário muda no efeito fica.
		// A marca vai direto nos dados que serão gravados: updateSource migraria os efeitos de novo como se fossem um item
		// incompleto (sem tipo), e as regras gerais tiravam o "transfer" de efeitos de armas e equipamentos.
		Hooks.on("preCreateItem", (item) => {
			seguro(() => marcarEfeitos(item._source));
		});
		Hooks.on("preCreateActor", (actor) => {
			seguro(() => {
				for (const item of actor._source.items ?? []) marcarEfeitos(item);
			});
		});
		Hooks.on("preUpdateActiveEffect", (effect, changes, options) => {
			seguro(() => guardarCaixaMarcada(changes));
			seguro(() => gravarRemendos(effect, changes, options));
		});
		// Encanto aplicado num item durante a sessão (aba de melhorias): as correções que dependem do item
		// (Ameaçadora, Adamante, Gelo Eterno) valem já, sem esperar recarregar.
		Hooks.on("preCreateActiveEffect", (effect) => {
			const item = effect.parent;
			if (item?.documentName !== "Item" || !effect.system?.upgrade?.type) return;
			seguro(() => {
				const copia = effect.toObject();
				// Os outros efeitos do item vão junto só para consulta (Aprimorado procura a perícia do item).
				const outros = item.effects.map((e) => e.toObject());
				if (corrigirEncantosDoItem({ type: item.type, name: item.name, system: item._source.system, effects: [copia, ...outros] }, stats)) {
					effect.updateSource({ "system.changes": copia.system.changes, "system.abilityUse": copia.system.abilityUse, disabled: copia.disabled, flags: copia.flags });
				}
			});
		});
		// Falange da Decúria: "enquanto tiver pelo menos metade de seus PV" — abaixo disso o efeito sai.
		Hooks.on("updateActor", (actor, changes) => {
			if (!game.user.isActiveGM || !foundry.utils.hasProperty(changes, "system.attributes.pv")) return;
			const pv = actor.system.attributes?.pv;
			if (!pv || pv.value >= pv.max / 2) return;
			const ids = actor.effects.filter((e) => e.getFlag(MODULE_ID, "acabaAbaixoDaMetade")).map((e) => e.id);
			if (ids.length) actor.deleteEmbeddedDocuments("ActiveEffect", ids);
		});
		// Efeito com origem num compêndio ainda não aberto (Bola de Fogo do Pergaminho de Bola de Fogo): o
		// sistema lia a entrada do índice como documento e quebrava ao criar o efeito (inclusive na limpeza de
		// ids repetidos que ele faz ao carregar o mundo). Só documentos de verdade contam como ancestrais.
		wrap("CONFIG.ActiveEffect.documentClass.prototype.getAncestors", function (wrapped, ...args) {
			try {
				return wrapped(...args);
			} catch {
				const ancestors = {};
				for (const uuid of [this.origin, this._stats?.duplicateSource]) {
					let parent = uuid ? foundry.utils.fromUuidSync(uuid, { strict: false }) : null;
					while (parent?.collectionName) {
						ancestors[parent.collectionName.replace(/s$/, "")] = parent;
						parent = parent.parent;
					}
				}
				return ancestors;
			}
		});
		// @implantes (Procedimento Inicial: –1 por implante em três perícias): quantos implantes a ficha tem.
		wrap("CONFIG.Actor.documentClass.prototype.getRollData", function (wrapped, ...args) {
			const data = wrapped(...args);
			try {
				if (data && typeof data === "object" && data.implantes === undefined) data.implantes = this.items?.filter?.((i) => /^implante\s*:/i.test(i.name ?? "")).length ?? 0;
				// @patamar (Devoção Ampla: "+2 PM por patamar"): 1 iniciante, 2 veterano, 3 campeão, 4 lenda (JdA p. 35).
				if (data && typeof data === "object" && data.patamar === undefined) {
					const nivel = Number(this.system?.attributes?.nivel?.value) || 1;
					data.patamar = nivel <= 4 ? 1 : nivel <= 10 ? 2 : nivel <= 16 ? 3 : 4;
				}
			} catch (error) {
				warn("Falha ao contar os implantes.", error);
			}
			return data;
		});
		// Desprezar a Realidade: a rolagem do compêndio ("1d100cs<(min(20+(@Tormenta2*5),50))") não é uma fórmula que o
		// Foundry leia. A chance vem da regra: 20%, +5% a cada dois outros poderes da Tormenta, no máximo 50%.
		wrap("CONFIG.Item.documentClass.prototype.roll", function (wrapped, ...args) {
			const parte = this.name === "Desprezar a Realidade" && this.actor ? this.system?.rolls?.[0]?.parts?.[0] : null;
			if (!parte || !/cs</.test(String(parte[0] ?? ""))) return wrapped(...args);
			const outros = this.actor.items.filter((i) => i.id !== this.id && i.type === "poder" && /^tormenta$/i.test(String(i.system?.subtipo ?? "").trim())).length;
			const formula = `1d100cs<=${Math.min(20 + 5 * Math.floor(outros / 2), 50)}`;
			// O sistema rola uma cópia feita dos dados gravados (_source): a troca vai nos dois, e volta depois da rolagem.
			const fonte = this._source?.system?.rolls?.[0]?.parts?.[0];
			const originais = [parte[0], fonte?.[0]];
			parte[0] = formula;
			if (fonte) fonte[0] = formula;
			const resultado = wrapped(...args);
			Promise.resolve(resultado)
				.finally(() => {
					parte[0] = originais[0];
					if (fonte) fonte[0] = originais[1];
				})
				.catch(() => {});
			return resultado;
		});
		// Acrobático e Sombrio usam "@item.pda" ("ignora a penalidade de armadura do item"), mas o valor
		// vai como texto para a lista de bônus e é resolvido depois, sem o item: virava 0.
		// Troca pelo número na hora de aplicar (e na estimativa usada pela regra de acúmulo).
		wrap("CONFIG.ActiveEffect.documentClass.applyChange", function (wrapped, targetDoc, change, ...args) {
			const item = change?.effect?.parent;
			if (item?.documentName === "Item" && String(change.value).includes("@item.pda")) {
				change = { ...change, value: String(change.value).replaceAll("@item.pda", String(penalidadeDoItem(item))) };
			}
			return wrapped(targetDoc, change, ...args);
		});
		wrap("CONFIG.ActiveEffect.documentClass.prototype.getReplacementData", function (wrapped, baseData, ...args) {
			const data = wrapped(baseData, ...args);
			const item = this.parent?.documentName === "Item" ? this.parent : null;
			if (!item || !this.system?.changes?.some((c) => String(c.value).includes("@item."))) return data;
			return { ...data, item: { pda: penalidadeDoItem(item) } };
		});
	},
	ready() {
		const total = Object.values(stats).reduce((a, b) => a + b, 0);
		if (total) log(`Correções de dados aplicadas ao carregar: ${total}`, stats);
	}
};
