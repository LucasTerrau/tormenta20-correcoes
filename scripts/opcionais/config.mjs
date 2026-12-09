import { MODULE_ID } from "../constants.mjs";

/**
 * Regras opcionais do Heróis de Arton (cap. 4, p. 280–331). Todas começam desligadas: o mestre liga na janela
 * "Regras opcionais (Heróis de Arton)" das configurações do módulo. Valem na hora, sem recarregar.
 */
export const PADRAO = {
	atributos: {
		// Métodos que o criador oferece. "pontos" e "rolagem" são os do livro básico (JdA p. 17).
		metodos: ["pontos", "rolagem"],
		// Pontos Variados (HdA p. 281): 5 para campanhas pé no chão, 15 para épicas.
		pontos: 10,
		// Quantas vezes o jogador pode rolar de novo (–1 = sem limite). O mestre rola quantas quiser.
		rerrolagens: -1,
		// Clássica "raiz": os valores vão na ordem (Força, Destreza…).
		classicaEmOrdem: false,
		// Rolagem da mesa, montada pelo mestre.
		personalizada: { nome: "Rolagem da mesa", formula: "4d6kh3", quantidade: 6, manter: 6, conversao: "tabela", emOrdem: false, minimoSoma: "", valoresFixos: "" }
	},
	devocoesAbertas: false,
	panteaoGuerraArtoniana: false,
	complicacoes: false,
	idades: false,
	objetivos: false,
	papeis: false,
	criticos: false,
	ataquesMirados: false,
	falhasCriticas: false,
	falhasPrimeiroAtaque: false,
	morteAlternativa: false,
	// "nenhuma", "lesoes" ou "ferimentos" (Ferimento Permanente no lugar da lesão).
	lesoes: "nenhuma",
	desafiandoMorte: false,
	desafiandoCruel: false,
	maisArmasAgeis: false,
	rdCombinada: false,
	coberturaLeve: false,
	culinaria: false,
	exploracao: false,
	dominios: false,
	batalhas: false
};

/** Valores atuais (o que não foi gravado vem do padrão). */
export function opcoes() {
	let gravado = {};
	try {
		gravado = game.settings.get(MODULE_ID, "opcionais") ?? {};
	} catch {
		gravado = {};
	}
	return foundry.utils.mergeObject(foundry.utils.deepClone(PADRAO), gravado, { inplace: false, insertKeys: true });
}

/** Uma regra opcional (caminho com ponto: "atributos.pontos"). */
export const opcional = (caminho) => foundry.utils.getProperty(opcoes(), caminho);

export async function gravarOpcoes(valores) {
	await game.settings.set(MODULE_ID, "opcionais", valores);
	Hooks.callAll(`${MODULE_ID}.opcionais`, valores);
}

export function registrarOpcionais(Janela) {
	game.settings.register(MODULE_ID, "opcionais", {
		scope: "world",
		config: false,
		type: Object,
		default: foundry.utils.deepClone(PADRAO)
	});
	game.settings.registerMenu(MODULE_ID, "menuOpcionais", {
		name: "Regras opcionais (Heróis de Arton)",
		label: "Regras opcionais",
		hint: "Métodos de atributo (Clássica, Épica, Valkaria, Khalmyr, Nimb, Pontos Variados e uma rolagem da mesa), Raças e Devoções Abertas, Complicações, Idades, tabelas de acertos e falhas críticas, Teste de Morte. Com o módulo Painéis do Mestre: Objetivos Heroicos, Papéis no Grupo, Culinária, Exploração de Masmorras, Domínios e Batalhas em Massa.",
		icon: "fa-solid fa-book-open",
		type: Janela,
		restricted: true
	});
}
