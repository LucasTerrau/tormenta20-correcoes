/**
 * Dados dos Suplementos de Arton (Heróis, Deuses, Guia de Deuses Menores, Distinções, Ameaças e Atlas)
 * conferidos contra os livros: tabela gerada em suplementos-efeitos.mjs (dev/gerar-suplementos.mjs) e
 * três regras gerais que respondem pela maior parte dos erros.
 */
import { MODULE_ID } from "../constants.mjs";
import { caixaEscolhida } from "./legado.mjs";
import { EFEITOS, ITENS } from "./suplementos-efeitos.mjs";

/** Rótulos das perícias (o teste compara abilityUse.names com o rótulo exato). */
const PERICIAS = [
	"Acrobacia", "Adestramento", "Atletismo", "Atuação", "Cavalgar", "Conhecimento", "Cura", "Diplomacia", "Enganação",
	"Fortitude", "Furtividade", "Guerra", "Iniciativa", "Intimidação", "Intuição", "Investigação", "Jogatina", "Ladinagem",
	"Luta", "Misticismo", "Nobreza", "Percepção", "Pilotagem", "Pontaria", "Reflexos", "Religião", "Sobrevivência", "Vontade"
];
const normalizar = (texto) => String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const PERICIA_POR_NOME = new Map(PERICIAS.map((p) => [normalizar(p), p]));

const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function contar(stats, regra) {
	if (stats) stats[regra] = (stats[regra] ?? 0) + 1;
}

/** Mescla o patch no alvo (objetos por campo, listas inteiras). @returns {boolean} se mudou */
export function mesclar(alvo, patch) {
	let mudou = false;
	for (const [k, v] of Object.entries(patch)) {
		if (ehObjeto(v) && ehObjeto(alvo[k])) {
			if (mesclar(alvo[k], v)) mudou = true;
		} else if (JSON.stringify(alvo[k]) !== JSON.stringify(v)) {
			alvo[k] = structuredClone(v);
			mudou = true;
		}
	}
	return mudou;
}

/** Assinatura curta de uma correção da tabela: muda quando a correção muda numa versão nova do módulo. */
export function assinatura(patch) {
	const texto = JSON.stringify(patch);
	let h = 0;
	for (let i = 0; i < texto.length; i++) h = (Math.imul(h, 31) + texto.charCodeAt(i)) | 0;
	return (h >>> 0).toString(36);
}

/**
 * Correção de efeito da tabela que respeita o que foi gravado depois dela. As correções valem na memória a cada
 * carga; quando o efeito é gravado com a correção (o item vai do compêndio para a ficha, ou o usuário muda o efeito),
 * ele leva a marca `remendos.<chave>`, e a partir daí o que está gravado manda: o jogador que liga "Montaria
 * Veterano" continua com ela ligada depois de recarregar. Sem isso a tabela desligava o efeito de novo a cada F5.
 */
export function remendarEfeito(ef, chave, patch) {
	if (ef?.flags?.[MODULE_ID]?.remendos?.[chave] === assinatura(patch)) return false;
	const mudou = mesclar(ef, patch);
	// Correção que tira o "de uso" (bônus passivo): a marca antiga do v13 também sai. Senão o migrateData do próprio
	// efeito, que roda depois do item, via a marca e convertia o efeito de volta em opção de uso (Conforto do Aço,
	// Escudo de Couro, Tatuagem Mística e outros 9 nunca valiam).
	if (patch?.system?.onuse === false && ef.flags?.tormenta20?.onuse) {
		ef.flags.tormenta20.onuse = false;
		return true;
	}
	return mudou;
}

export function setarCaminho(obj, caminho, valor) {
	const partes = caminho.split(".");
	let atual = obj;
	for (const p of partes.slice(0, -1)) {
		if (!ehObjeto(atual[p]) && !Array.isArray(atual[p])) atual[p] = {};
		atual = atual[p];
	}
	const ultima = partes.at(-1);
	if (JSON.stringify(atual[ultima]) === JSON.stringify(valor)) return false;
	atual[ultima] = structuredClone(valor);
	return true;
}

/** O subtipo (classe, divindade…) confere quando a correção traz um: cópias com mesmo nome e mesmo id existem. */
const mesmoSubtipo = (correcao, item) => !correcao.subtipo || normalizar(correcao.subtipo) === normalizar(item.system?.subtipo);

const resumoDasAlteracoes = (changes) => JSON.stringify((changes ?? []).map((c) => [c.key, c.type, String(c.value)]));

/** Efeito criado pela correção e já gravado num item: alterações e marcas do módulo voltam às da tabela. */
export function atualizarEfeitoNovo(existente, novo) {
	let mudou = false;
	if (resumoDasAlteracoes(existente.system?.changes) !== resumoDasAlteracoes(novo.system?.changes)) {
		existente.system ??= {};
		existente.system.changes = structuredClone(novo.system?.changes ?? []);
		mudou = true;
	}
	const marcas = novo.flags?.[MODULE_ID];
	if (marcas) {
		existente.flags ??= {};
		existente.flags[MODULE_ID] ??= {};
		if (mesclar(existente.flags[MODULE_ID], marcas)) mudou = true;
	}
	return mudou;
}

/** Correções da tabela: efeitos (pelo _id, conferindo o nome e o subtipo do item) e o próprio item. */
const entradaDoEfeito = (item, ef) => (EFEITOS[ef?._id] ?? []).find((e) => e.item === item?.name && mesmoSubtipo(e, item));

/** Correções da tabela dos suplementos que valem para este efeito (para gravar a marca junto). */
export function remendosDosSuplementos(item, ef) {
	const entrada = entradaDoEfeito(item, ef);
	return entrada ? [{ chave: "sup", patch: entrada.patch }] : [];
}

function aplicarTabela(item, stats) {
	let mudou = false;
	// Atualização parcial (só os campos mudados): nada de tabela, senão ela entra no que vai ser gravado.
	if (!item.type) return false;
	for (const ef of item.effects ?? []) {
		const entrada = entradaDoEfeito(item, ef);
		if (entrada && remendarEfeito(ef, "sup", entrada.patch)) {
			contar(stats, "suplemento-efeito");
			mudou = true;
		}
	}
	for (const correcao of ITENS) {
		const casa = (correcao.id && item._id === correcao.id) || (item.name === correcao.nome && (!correcao.tipo || item.type === correcao.tipo) && mesmoSubtipo(correcao, item));
		if (!casa) continue;
		for (const [caminho, valor] of Object.entries(correcao.patch)) {
			if (setarCaminho(item, caminho, valor)) {
				contar(stats, "suplemento-item");
				mudou = true;
			}
		}
		item.effects ??= [];
		for (const novo of correcao.novos) {
			const existente = item.effects.find((e) => e._id === novo._id);
			if (existente) {
				// Já gravado (o item veio do compêndio corrigido para a ficha): segue a versão atual da correção.
				if (atualizarEfeitoNovo(existente, novo)) {
					contar(stats, "suplemento-efeito-novo");
					mudou = true;
				}
				continue;
			}
			item.effects.push(structuredClone(novo));
			contar(stats, "suplemento-efeito-novo");
			mudou = true;
		}
	}
	return mudou;
}

/**
 * Regras gerais:
 * - nomes de perícia em minúscula ou sem acento ("luta", "Intimidacao") nunca casavam com o teste;
 * - efeito de uso da própria arma com "ataque" (types: attack) valia para as outras armas e nunca para
 *   ela: vira "própria" (self), como nos encantos do sistema;
 * - efeito temporário em item que não é arma nem equipamento não é transferido (como na migração 1.6
 *   do sistema): transferido, o Foundry o aplica para sempre, sem olhar a duração.
 */
function aplicarRegrasGerais(item, stats) {
	let mudou = false;
	const puxados = new Set((item.effects ?? []).flatMap((e) => (e.system?.changes ?? []).filter((c) => c.key === "efeito").map((c) => String(c.value))));
	for (const ef of item.effects ?? []) {
		const uso = ef.system?.abilityUse;
		if (Array.isArray(uso?.names) && uso.names.length) {
			const nomes = uso.names.map((n) => PERICIA_POR_NOME.get(normalizar(n)) ?? n);
			if (nomes.some((n, i) => n !== uso.names[i])) {
				uso.names = nomes;
				contar(stats, "nome-de-pericia");
				mudou = true;
			}
		}
		if (item.type === "arma" && ef.system?.onuse && Array.isArray(uso?.types) && uso.types.length === 1 && uso.types[0] === "attack" && !uso.names?.length) {
			uso.types = ["self"];
			contar(stats, "arma-propria");
			mudou = true;
		}
		const temporario = Number(ef.duration?.value) > 0 || Boolean(ef.duration?.expiry);
		// Opção de uso de poder com duração (Marca da Presa, Duelo, Postura de Combate…): o sistema nunca
		// oferece opção temporária de item, e nada a puxa. Sem duração, vira opção marcável a cada uso.
		// Em magias e consumíveis a opção temporária é o efeito que vai para o alvo (Arma Mágica, óleos):
		// fica como está.
		if (item.type === "poder" && ef.system?.onuse && ef.disabled && temporario && !puxados.has(ef.name)) {
			ef.duration = { ...(ef.duration ?? {}), value: null, units: "seconds", expiry: null };
			contar(stats, "opcao-de-poder-sem-duracao");
			mudou = true;
			continue;
		}
		if (!["arma", "equipamento"].includes(item.type) && temporario && ef.transfer && !ef.flags?.[MODULE_ID]?.companheiroDe && !caixaEscolhida(ef)) {
			ef.transfer = false;
			contar(stats, "temporario-sem-transferir");
			mudou = true;
		}
	}
	return mudou;
}

const ATRIBUTO_POR_NOME = { inteligencia: "int", sabedoria: "sab", carisma: "car" };

/**
 * A habilidade Magias das classes dos suplementos (Frade, Usurpador, Ermitão…) diz "você soma sua Sabedoria no seu
 * total de PM", mas não traz o efeito que o sistema põe nas classes do Jogo do Ano (Magias (Clérigo):
 * pm.atributos.sab ligado): o atributo nunca entrava nos PM. Nas variantes do arcanista (Necromante) o atributo vem do
 * Caminho ("Seu atributo-chave para magias é Inteligência"), como nos Caminhos do arcanista que este módulo cria.
 * Lê o atributo do texto e cria o mesmo efeito.
 */
function atributoNosPm(item, stats) {
	if (item.type !== "poder") return false;
	// "Magias (Frade)" etc.; o Místico (Guia de NPCs) tem a habilidade só como "Magias".
	const magias = /^Magias( \(|$)/.test(item.name ?? "");
	const caminho = /^Caminho do Arcanista/.test(item.name ?? "");
	if (!magias && !caminho) return false;
	const texto = normalizar(String(item.system?.description?.value ?? "").replace(/<[^>]+>|&nbsp;/g, " ")).replace(/\s+/g, " ");
	const m = magias
		? texto.match(/soma (?:sua|seu) (?:bonus de )?(inteligencia|sabedoria|carisma) (?:no|em|ao) seu total de pm/)
		: texto.match(/seu atributo-chave para (?:lancar )?magias e (inteligencia|sabedoria|carisma)/);
	if (!m) return false;
	item.effects ??= [];
	const jaSoma = item.effects.some((e) => (e.system?.changes ?? []).some((c) => String(c.key).startsWith("system.attributes.pm.atributos.")));
	if (jaSoma) return false;
	const atributo = ATRIBUTO_POR_NOME[m[1]];
	item.effects.push({
		_id: `t20cPmAtr${atributo[0].toUpperCase()}${atributo.slice(1)}0000`,
		name: item.name,
		img: item.img,
		type: "base",
		transfer: true,
		disabled: false,
		duration: { value: null, units: "seconds", expiry: null, expired: false },
		flags: { [MODULE_ID]: { atributoNosPm: atributo } },
		system: {
			changes: [{ key: `system.attributes.pm.atributos.${atributo}`, value: true, priority: null, type: "override", phase: "initial" }],
			targets: [],
			status: null,
			onuse: false,
			abilityUse: { description: "", automatic: false, aumenta: false, custo: null, names: [], types: [] },
			aura: { isAura: false, range: 0, disposition: [] }
		},
		description: "",
		statuses: [],
		sort: 0
	});
	contar(stats, "magias-atributo-nos-pm");
	return true;
}

/** @returns {boolean} se mudou algo */
export function corrigirSuplementos(item, stats) {
	if (!item) return false;
	const tabela = aplicarTabela(item, stats);
	const gerais = aplicarRegrasGerais(item, stats);
	const pm = atributoNosPm(item, stats);
	return tabela || gerais || pm;
}
