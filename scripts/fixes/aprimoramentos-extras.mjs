import { MODULE_ID } from "../constants.mjs";
import { warn } from "../util.mjs";

const PACOTE = `${MODULE_ID}.aprimoramentos`;

/**
 * Falta: o catálogo de aprimoramentos do sistema (CONFIG.upgradeEffects, de onde saem as opções da aba
 * Aprimoramentos e da fabricação) só tem os 101 do Tormenta20 JdA. Ficavam de fora o couro de dragão (JdA p. 312),
 * as melhorias de Heróis de Arton, Ameaças de Arton e Deuses de Arton, os materiais de Ameaças de Arton (casco de
 * monstro, lanajuste e prata tinham preço na tabela do módulo, mas não apareciam para escolher), os encantos de
 * Heróis de Arton e as inovações de Deuses de Arton.
 * Correção: os efeitos do compêndio tormenta20-correcoes.aprimoramentos (dev/gerar-aprimoramentos.mjs) entram no
 * catálogo. O sistema monta o catálogo no "ready" atribuindo uma lista nova e depois enchendo e ordenando; o módulo
 * vigia essa atribuição e junta os seus à lista, venha ela antes ou depois de o compêndio terminar de carregar.
 */
let extras = null;
let lista = null;

function juntar() {
	if (!extras || !Array.isArray(lista)) return;
	const ja = new Set(lista.map((e) => e.uuid));
	const novos = extras.filter((e) => !ja.has(e.uuid));
	if (!novos.length) return;
	lista.push(...novos);
	lista.sort((a, b) => a.name.localeCompare(b.name));
}

async function carregar() {
	const pack = game.packs.get(PACOTE);
	if (!pack) return warn(`Compêndio ${PACOTE} não encontrado; os aprimoramentos de outros livros ficam de fora.`);
	const TextEditor = foundry.applications.ux.TextEditor.implementation;
	const docs = await pack.getDocuments();
	const entradas = [];
	for (const effect of docs) {
		entradas.push({
			identifier: effect.system.identifier,
			uuid: effect.uuid,
			name: effect.name,
			img: effect.img,
			link: effect.toAnchor().outerHTML,
			type: effect.system.upgrade?.type,
			group: effect.folder?.name,
			itemType: new Set(effect.system.upgrade?.itemType ?? []),
			description: await TextEditor.enrichHTML(effect.description)
		});
	}
	extras = entradas;
	juntar();
}

export default {
	id: "aprimoramentosExtras",
	name: "Aprimoramentos de outros livros",
	hint: "Põe na aba Aprimoramentos e na fabricação os materiais, melhorias, encantos e inovações de Heróis, Ameaças e Deuses de Arton e o couro de dragão.",
	init() {
		lista = CONFIG.upgradeEffects ?? null;
		Object.defineProperty(CONFIG, "upgradeEffects", {
			configurable: true,
			enumerable: true,
			get: () => lista,
			set: (valor) => {
				lista = valor;
				juntar();
			}
		});
		Hooks.once("setup", () => {
			carregar().catch((error) => warn("Falha ao carregar os aprimoramentos de outros livros.", error));
		});
	}
};
