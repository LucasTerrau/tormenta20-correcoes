/**
 * Poderes e magias cujo texto promete uma mecânica que o item não fazia (a fase "promessas" da caça a bugs acha esses
 * casos comparando o texto com os efeitos e as rolagens). O que dá para automatizar sem perguntar nada vira:
 * - rolagem de PV ou PM temporários: o cartão ganha o botão de aplicar (tipos curatpv e curatpm do sistema);
 * - efeito no cartão com a condição que o poder impõe (no alvo ou em você), para aplicar com um clique;
 * - opção de uso no item que o poder melhora (os Golpes do místico no Ataque Elemental, Pancada Estonteante no ataque);
 * - efeito passivo quando o bônus vale sempre (escalada, imunidade a desprevenido, PM por poder da Tormenta);
 * - bônus que crescem com os PM gastos usam a variável @modificador, como a Fúria (+1 por PM escolhido na janela).
 * O que depende de algo que a ficha não sabe (de onde vieram os PV temporários, o círculo da magia que acabou de ser
 * lançada, a criatura que atacou) fica de fora; dev/qa/conhecidos.json diz o motivo de cada um.
 */
import { MODULE_ID } from "../constants.mjs";
import { mesclar } from "./suplementos.mjs";

const mudanca = (key, type, value) => ({ key, type, value, phase: "initial", priority: null });

const SEM_DURACAO = { value: null, units: "seconds", expiry: null };
const UMA_RODADA = { value: 1, units: "rounds", expiry: "turnStart" };
const CENA = { value: null, units: "rounds", expiry: "sceneEnd" };

/** Nome de cada condição como o sistema a guarda: o cartão troca o efeito com esse nome pela condição de verdade. */
const CONDICOES = {
	abalado: "Abalado",
	agarrado: "Agarrado",
	alquebrado: "Alquebrado",
	apavorado: "Apavorado",
	atordoado: "Atordoado",
	caido: "Caído",
	cego: "Cego",
	confuso: "Confuso",
	desprevenido: "Desprevenido",
	emchamas: "Em Chamas",
	enfeiticado: "Enfeitiçado",
	enjoado: "Enjoado",
	enredado: "Enredado",
	esmorecido: "Esmorecido",
	exausto: "Exausto",
	fascinado: "Fascinado",
	fatigado: "Fatigado",
	fraco: "Fraco",
	frustrado: "Frustrado",
	inconsciente: "Inconsciente",
	indefeso: "Indefeso",
	lento: "Lento",
	ofuscado: "Ofuscado",
	paralisado: "Paralisado",
	pasmo: "Pasmo",
	sangrando: "Sangrando",
	vulneravel: "Vulnerável"
};

const marcas = () => ({ [MODULE_ID]: { promessa: true } });

/** Efeito do cartão (não vai para a ficha de quem tem o poder; o botão aplica em quem estiver selecionado). */
function cartao(id, nome, changes, duracao = SEM_DURACAO) {
	return { _id: id, name: nome, img: null, type: "base", transfer: false, disabled: false, duration: { ...duracao }, system: { changes, onuse: false }, flags: marcas() };
}
const condicao = (id, status) => cartao(id, CONDICOES[status], []);

/** Efeito passivo: vale na ficha enquanto o personagem tiver o poder. */
function passivo(id, nome, changes, { escolha = null } = {}) {
	const flags = marcas();
	if (escolha) flags[MODULE_ID].escolha = escolha;
	return { _id: id, name: nome, img: null, type: "base", transfer: true, disabled: !!escolha, duration: { ...SEM_DURACAO }, system: { changes, onuse: false }, flags };
}

/** Opção na janela de uso. `proprio`: só no uso do próprio item (como o +1 PM da Fúria). */
function aoUsar(id, nome, changes, { types = [], names = [], custo = null, aumenta = false, proprio = false, descricao = "" } = {}) {
	return {
		_id: id,
		name: nome,
		img: null,
		type: "base",
		transfer: !proprio,
		disabled: true,
		duration: { ...SEM_DURACAO },
		description: descricao,
		system: { changes, onuse: true, abilityUse: { description: descricao, automatic: false, aumenta, custo, names, types: proprio ? ["self"] : types } },
		flags: marcas()
	};
}

/** Rolagem que o cartão mostra com o botão de aplicar. */
const rolagem = (nome, formula, tipo) => ({ name: nome, key: "", type: "dano", parts: [[formula, tipo, ""]], versatil: "", adaptavel: "" });
const pvTemp = (nome, formula) => rolagem(nome, formula, "curatpv");

/** Muda a execução só quando o item ainda tem a do compêndio (passiva ou vazia). */
const execucao = (valor) => (item) => {
	const ativ = (item.system ??= {}).ativacao ??= {};
	if (ativ.execucao && ativ.execucao !== "passive") return false;
	ativ.execucao = valor;
	return true;
};

const id = (base, n) => `${base.slice(0, 11)}p20c${n}`;
const golpe = (base, nome, status, efeito) => ({
	nome,
	novos: [aoUsar(id(base, 0), `${nome}: ${CONDICOES[status].toLowerCase()}`, [mudanca("condicao", "add", status)], { names: ["Ataque Elemental"], descricao: `Se acertar, o alvo fica ${efeito} (Reflexos CD Sab evita).` })]
});
const soCondicoes = (base, nome, ...status) => ({ nome, novos: status.map((s, i) => condicao(id(base, i), s)) });
/** Teste de perícia que o cartão rola (teste oposto: o total vale como CD da resistência do alvo). */
const teste = (nome, pericia) => ({ name: nome, key: "", type: "formula", parts: [[`1d20 + @pericias.${pericia}.value`, "", ""]], versatil: "", adaptavel: "" });
/** Resistência que o cartão mostra (o item vinha sem ela). */
const resistencia = (txt, atributo) => (item) => {
	const res = (item.system ??= {}).resistencia ??= {};
	if (res.txt) return false;
	Object.assign(res, { txt, ...(atributo ? { atributo } : {}) });
	return true;
};
const voo = (base, nome, formula, duracao) => cartao(id(base, 0), `${nome} (voo)`, [mudanca("system.attributes.movement.fly.base", "override", formula)], duracao);
const igualAoTerrestre = (base, nome, tipo, rotulo) => ({ nome, novos: [passivo(id(base, 0), `${nome} (${rotulo})`, [mudanca(`system.attributes.movement.${tipo}.base`, "override", "@attributes.movement.walk.base")])] });

const TIPOS_DRAGAO = [
	["acido", "ácido"],
	["eletricidade", "eletricidade"],
	["fogo", "fogo"],
	["frio", "frio"]
];

/** Por id no compêndio (sistema ou Suplementos de Arton). */
const PROMESSAS = {
	/* ---------------- PV e PM temporários ---------------- */
	"43OxhX7uIOWhnj0c": { nome: "Missa: Bênção da Vida", rolagens: [pvTemp("PV temporários (nível + Sabedoria)", "@nivel + @sab")] },
	Bfd90SeTsaSbrKPn: { nome: "Armadura da Honra", rolagens: [pvTemp("PV temporários até o fim da cena (nível + Carisma)", "@nivel + @car")] },
	OR8gD7LYI6dYuA60: { nome: "Serenidade dos Kami", rolagens: [pvTemp("PV temporários (nível + Sabedoria)", "@nivel + @sab")], ajuste: execucao("move") },
	LYbw8DiuWXlcI1N4: { nome: "Corpo Elemental", rolagens: [pvTemp("PV temporários por uma cena (5 por círculo; o dobro junto do elemento)", "5 * @circulo")], ajuste: execucao("move") },
	"2nrZOB5LDgPzMIQz": { nome: "Canalizar Abençoado", rolagens: [pvTemp("10 PV temporários para as criaturas afetadas", "10")] },
	QNyhuOV2vB5MXrWM: { nome: "Entrada Triunfal", rolagens: [pvTemp("PV temporários (metade dos PV máximos)", "floor(@attributes.pv.max / 2)")] },
	sDYcGxmYfVJaMSpc: { nome: "Auspício do Crepúsculo", rolagens: [pvTemp("5 PV temporários por acerto, sob escuridão (cumulativos)", "5")] },
	"6axznRbTV3nQvoR9": {
		nome: "Barganha Planar",
		rolagens: [rolagem("Abissal: dano de trevas", "2d8+2", "trevas"), pvTemp("Celestial: PV temporários", "4d8+4"), rolagem("Elemental: dano do tipo escolhido", "2d12+2", "")],
		novos: [condicao(id("6axznRbTV3nQvoR9", 0), "abalado")]
	},
	RLBhyAnxLXWj8thK: { nome: "Transformação de Guerra", rolagens: [pvTemp("30 PV temporários", "30")] },
	irVr5pJiREIGsiUe: { nome: "Heroísmo", rolagens: [pvTemp("40 PV temporários", "40")], acrescentar: { ShTxB5z4GbrqS05H: [mudanca("system.tracos.ic.value", "add", "medo")] } },
	"7BNt1YgUSayLyfDC": { nome: "Magnata", rolagens: [pvTemp("10 PV temporários por tibar de ouro gasto (cumulativos, até o fim da cena)", "10")] },
	cE8d4Bc3bdIucy1W: { nome: "Aristocrata Dai’zenshi", rolagens: [rolagem("PM temporários (1 a cada dois níveis)", "@meionivel", "curatpm")] },

	/* ---------------- Condições no cartão ---------------- */
	// Magias do JdA cujo cartão não trazia a condição do texto (achadas no torneio de duplas, 08/12/2026). A duração
	// própria (atordoado por 1 rodada) vale graças à correção "Condições do cartão com a duração da habilidade".
	// Leque Cromático: atordoados por 1 rodada (uma vez por cena; quem passa na Vontade não fica) e ofuscados pela cena.
	g48EeeYhek5Wh5Ll: { nome: "Leque Cromático", novos: [cartao(id("g48EeeYhek5Wh5Ll", 0), CONDICOES.atordoado, [], UMA_RODADA), condicao(id("g48EeeYhek5Wh5Ll", 1), "ofuscado")] },
	// Hipnotismo: o alvo fica fascinado (1d4 rodadas, que o mestre conta: a duração do item é "especial").
	N1xVfw9A8TiYeLae: soCondicoes("N1xVfw9A8TiYeLae", "Hipnotismo", "fascinado"),
	// Enfeitiçar: o alvo fica enfeitiçado pela cena.
	lJYJQFhk5oai46Ty: soCondicoes("lJYJQFhk5oai46Ty", "Enfeitiçar", "enfeiticado"),
	// Comando: a ordem "Pare" deixa o alvo pasmo por 1 rodada; as outras são narração.
	rjB5WyNkH0eInOGW: soCondicoes("rjB5WyNkH0eInOGW", "Comando", "pasmo"),
	// Adaga Mental: atordoado por 1 rodada (uma vez por cena). O efeito "Adaga Mental (Atordoado)" do sistema vem vazio.
	xfYTGGsdd81Pa0AN: { nome: "Adaga Mental", novos: [cartao(id("xfYTGGsdd81Pa0AN", 0), CONDICOES.atordoado, [], UMA_RODADA)] },
	// Amedrontar: quem falha fica apavorado por 1 rodada e depois abalado; quem passa, abalado por 1d4 rodadas.
	m14TgW19d1JTBz8U: { nome: "Amedrontar", novos: [cartao(id("m14TgW19d1JTBz8U", 0), CONDICOES.apavorado, [], UMA_RODADA), condicao(id("m14TgW19d1JTBz8U", 1), "abalado")] },
	// Segunda caça (08/12/2026, detector de condições com plural e particípio): magias do livro básico cujo cartão não
	// trazia a condição do texto (efeito vazio com o nome da magia, ou nenhum). Duração fixa do texto quando há; o resto
	// fica com a da magia (correção "duracaoCondicoes"). De fora: Anular a Luz e Dispersar as Trevas (1d4 rodadas numa
	// magia de cena, que a duração da magia esticaria) e as de efeito por escolha (Rogar Maldição, Palavra Primordial).
	tMZhHyjssqzaEe1L: soCondicoes("tMZhHyjssqzaEe1L", "Teia", "enredado"),
	sSUOYxFZVrthYvfn: soCondicoes("sSUOYxFZVrthYvfn", "Controlar Plantas", "enredado"),
	Cs46oTuzFnIuqFN3: soCondicoes("Cs46oTuzFnIuqFN3", "Amarras Etéreas", "agarrado"),
	LFz30FCDJrLJwSrW: soCondicoes("LFz30FCDJrLJwSrW", "Sopro das Uivantes", "caido"),
	bs3SycPD7ENusrfH: { nome: "Miasma Mefítico", novos: [cartao(id("bs3SycPD7ENusrfH", 0), CONDICOES.enjoado, [], UMA_RODADA)] },
	wzEx37udhiSSTeFD: { nome: "Raio Solar", novos: [cartao(id("wzEx37udhiSSTeFD", 0), CONDICOES.ofuscado, [], UMA_RODADA)] },
	// Crânio Voador: abalado; quem já estava abalado fica apavorado por 1d4 rodadas (o mestre conta).
	CgK2xhGbfCc6BkWy: soCondicoes("CgK2xhGbfCc6BkWy", "Crânio Voador", "abalado", "apavorado"),
	// Desespero Esmagador: fracos e frustrados até o fim da cena (1 rodada para quem passa: o mestre ajusta).
	u2Yo7BCg7xOrQJyF: soCondicoes("u2Yo7BCg7xOrQJyF", "Desespero Esmagador", "fraco", "frustrado"),
	// Imobilizar: paralisado; quem passa fica lento (o cartão traz as duas, o mestre aplica a certa).
	vwpjRRdyR0iHI1TH: soCondicoes("vwpjRRdyR0iHI1TH", "Imobilizar", "paralisado", "lento"),
	// Raio Polar: paralisado no bloco de gelo; quem passa fica lento por 1 rodada.
	KQTBh5aVCqDUSpvr: { nome: "Raio Polar", novos: [condicao(id("KQTBh5aVCqDUSpvr", 0), "paralisado"), cartao(id("KQTBh5aVCqDUSpvr", 1), CONDICOES.lento, [], UMA_RODADA)] },
	FYoig9D5AWpvNOHu: soCondicoes("FYoig9D5AWpvNOHu", "Erupção Glacial", "caido"),
	tVxVarpB0GaAoCp5: { nome: "Ferver Sangue", novos: [cartao(id("tVxVarpB0GaAoCp5", 0), CONDICOES.enjoado, [], UMA_RODADA)] },
	"9ApArOLIFHb2gcyx": soCondicoes("9ApArOLIFHb2gcyx", "Talho Invisível", "sangrando"),
	// Raio do Enfraquecimento: fatigado; quem passa fica vulnerável.
	hikpz9g3jwJoTcRZ: soCondicoes("hikpz9g3jwJoTcRZ", "Raio do Enfraquecimento", "fatigado", "vulneravel"),
	I7if4gOoxqXhdjcK: soCondicoes("I7if4gOoxqXhdjcK", "Chuva de Meteoros", "caido", "agarrado"),
	// Sono: em combate, exausto por 1 rodada e depois fatigado; fora de combate, inconsciente e caído.
	vTVcrCjSdnOmcIyi: {
		nome: "Sono",
		novos: [cartao(id("vTVcrCjSdnOmcIyi", 0), CONDICOES.exausto, [], UMA_RODADA), condicao(id("vTVcrCjSdnOmcIyi", 1), "fatigado"), condicao(id("vTVcrCjSdnOmcIyi", 2), "inconsciente"), condicao(id("vTVcrCjSdnOmcIyi", 3), "caido")]
	},
	// Palavras Afiadas (nobre): Diplomacia ou Intimidação contra a Vontade do alvo. Vencendo, o dano todo; perdendo,
	// metade. O cartão só rolava o dano.
	zcqfqdZfcQiOM5Sv: {
		nome: "Palavras Afiadas",
		rolagens: [teste("Diplomacia (oposto à Vontade do alvo)", "dipl"), teste("Intimidação (oposto à Vontade do alvo)", "inti")],
		ajuste: (item) => {
			const res = (item.system ??= {}).resistencia ??= {};
			if (res.txt !== "Vontade") return false;
			res.txt = "Vontade (teste oposto) reduz à metade";
			return true;
		}
	},
	// Montaria: Corcel do Deserto (Ameaças de Arton, parceiro): no Veterano, uma vez por rodada, 1 PM para causar 2d6 de
	// impacto numa criatura adjacente. Era +2d6 em todo ataque (a tabela dos suplementos tira a opção dos ataques).
	prV0G6KIoZAngvl4: {
		nome: "Montaria: Corcel do Deserto",
		rolagens: [rolagem("Veterano: 2d6 de impacto numa criatura adjacente (uma vez por rodada)", "2d6", "impacto")],
		ajuste: (item) => {
			if (!execucao("free")(item)) return false;
			item.system.ativacao.custo = 1;
			return true;
		}
	},
	"4B7V1Vr5EXSFKTTw": soCondicoes("4B7V1Vr5EXSFKTTw", "Rolamento Defensivo", "caido"),
	"5OwzZq1hHYmyZRbu": soCondicoes("5OwzZq1hHYmyZRbu", "Armadilha: Laço", "caido", "agarrado"),
	rkB6e5IamctEGp9J: soCondicoes("rkB6e5IamctEGp9J", "Imobilização", "indefeso"),
	xn9RfAp79NWrXSYI: soCondicoes("xn9RfAp79NWrXSYI", "Medo de Altura", "abalado"),
	"4XoNzxTDpzpymWjs": soCondicoes("4XoNzxTDpzpymWjs", "Medo de Altura", "abalado"),
	"6JVdxEReENJf25R2": soCondicoes("6JVdxEReENJf25R2", "Medo de Altura", "abalado"),
	d0Xo0L6stvBFjWhb: soCondicoes("d0Xo0L6stvBFjWhb", "Rendição", "alquebrado"),
	"4y0SRZs3DQcrryH5": soCondicoes("4y0SRZs3DQcrryH5", "Explosão Óssea", "fraco"),
	"74iXDNcgmqa1Il7Z": { ...soCondicoes("74iXDNcgmqa1Il7Z", "Constrição Atroz", "enredado"), ajuste: resistencia("Reflexos") },
	"6e0DK6X8psC1aKhE": soCondicoes("6e0DK6X8psC1aKhE", "Bloqueio Desconcertante", "desprevenido"),
	cMjHU3FS7fbfAbCz: soCondicoes("cMjHU3FS7fbfAbCz", "Alterar Programação", "confuso", "vulneravel"),
	TPcvIsUzS3LWZ0dD: soCondicoes("TPcvIsUzS3LWZ0dD", "Aversão a Sinos", "alquebrado", "esmorecido"),
	ij2EIKEfQlzDqZ5b: soCondicoes("ij2EIKEfQlzDqZ5b", "Meditação Mística (Elfo)", "fascinado"),
	u0K51akPwpsAEoHD: soCondicoes("u0K51akPwpsAEoHD", "Meditação Mística (Eiradaan)", "fascinado"),
	"1kmCeB0FaDbqWIBL": soCondicoes("1kmCeB0FaDbqWIBL", "Seduzir a Sorte", "frustrado"),
	DHxX4GPK6MKVd8Ye: soCondicoes("DHxX4GPK6MKVd8Ye", "Calma Lá", "pasmo"),
	DdsTniEJNk1rE3HG: soCondicoes("DdsTniEJNk1rE3HG", "Conhecimento Obscuro", "fatigado"),
	ZVUBnnPMFf3c5ES1: soCondicoes("ZVUBnnPMFf3c5ES1", "Efeito Cenográfico", "atordoado", "inconsciente"),
	xnznb8DQxPFEl0i8: soCondicoes("xnznb8DQxPFEl0i8", "Companheiro Dragão (Marca)", "atordoado"),
	ywbmgTqb0AvJGXrn: soCondicoes("ywbmgTqb0AvJGXrn", "Dança Hipnótica", "fascinado"),
	HPB4UcJKKndy1aCZ: soCondicoes("HPB4UcJKKndy1aCZ", "Manifestação Elemental: Trevas", "abalado"),
	fZSpYPwg0avVQcYg: soCondicoes("fZSpYPwg0avVQcYg", "Manifestação Elemental: Luz", "ofuscado"),
	LhLEk0TjFeGBkxIE: {
		nome: "Manifestação Elemental: Água",
		novos: [condicao(id("LhLEk0TjFeGBkxIE", 0), "caido"), cartao(id("LhLEk0TjFeGBkxIE", 1), "Bolha d'água (+4 na Defesa)", [mudanca("system.attributes.defesa.bonus", "add", 4)])]
	},
	NMmg03mYnpHVCU6F: {
		nome: "Asas Extraplanares",
		novos: [cartao(id("NMmg03mYnpHVCU6F", 0), "Asas Extraplanares (voo 12 m)", [mudanca("system.attributes.movement.fly.base", "override", 12)], UMA_RODADA), condicao(id("NMmg03mYnpHVCU6F", 1), "vulneravel")]
	},
	YbtL4vo0OzKWIlLF: { nome: "Implante: Asas", novos: [voo("YbtL4vo0OzKWIlLF", "Implante: Asas", "@attributes.movement.walk.base"), condicao(id("YbtL4vo0OzKWIlLF", 1), "vulneravel")] },
	// "Se ele (o parceiro) morrer, você fica atordoado."
	Di5nXfWPAjk9Fpuw: soCondicoes("Di5nXfWPAjk9Fpuw", "Familiar", "atordoado"),
	K1VJOHGSdTNpVm9X: soCondicoes("K1VJOHGSdTNpVm9X", "Bênção da Justiça: Montaria Sagrada", "atordoado"),
	"47XU6ZVqYfigWtzW": soCondicoes("47XU6ZVqYfigWtzW", "Melhor Amigo", "atordoado"),
	UB3sYP3377eAPcN2: soCondicoes("UB3sYP3377eAPcN2", "Linhagem Feérica", "alquebrado"),
	zIcI0vQGjAj1uCm0: soCondicoes("zIcI0vQGjAj1uCm0", "Mão da Divindade", "atordoado"),
	bTYmLsNGfcg4pFzu: soCondicoes("bTYmLsNGfcg4pFzu", "Terremoto", "atordoado", "agarrado"),
	uQKtqFd7ciS8zTRD: soCondicoes("uQKtqFd7ciS8zTRD", "Aprisionamento", "paralisado"),
	CsB04XRC35ab8qr4: soCondicoes("CsB04XRC35ab8qr4", "O Dobro ou Nada", "alquebrado"),
	sCOh5XYDX3R5klsi: soCondicoes("sCOh5XYDX3R5klsi", "O Dobro ou Nada", "alquebrado"),
	"26mqgcptz6gDRESE": { ...soCondicoes("26mqgcptz6gDRESE", "Olhar Atordoante", "atordoado"), ajuste: resistencia("Fortitude", "car") },
	XmeZD4lBN5sGF3fR: { ...soCondicoes("XmeZD4lBN5sGF3fR", "Olhar Petrificante", "lento"), ajuste: resistencia("Fortitude", "car") },
	On42GMXxgktKUghr: soCondicoes("On42GMXxgktKUghr", "Paranoico", "alquebrado"),
	SbWc4vl310Rrvbry: soCondicoes("SbWc4vl310Rrvbry", "Mimado", "frustrado"),
	TztIvj2b5BjIIBZe: soCondicoes("TztIvj2b5BjIIBZe", "Matugo", "alquebrado"),
	t20cMusicaBalada: soCondicoes("t20cMusicaBalada", "Música: Balada Fascinante", "fascinado"),

	/* ---------------- Opções de uso em outro item ---------------- */
	EEVl9fN5nVcafqlh: golpe("EEVl9fN5nVcafqlh", "Golpe Congelante", "lento", "lento por 1 rodada"),
	IUHaCsv2e35Hz5Cn: golpe("IUHaCsv2e35Hz5Cn", "Golpe Ardente", "emchamas", "em chamas"),
	d9ADLYytXgBOdmii: golpe("d9ADLYytXgBOdmii", "Golpe Ofuscante", "cego", "cego por 1 rodada"),
	rBUEpg7ALDiG5LGd: golpe("rBUEpg7ALDiG5LGd", "Golpe Pujante", "caido", "caído"),
	uhLJlxj5DO0gEGAd: golpe("uhLJlxj5DO0gEGAd", "Golpe Cortante", "sangrando", "sangrando"),
	fXns1gnQL3Ypgdbd: {
		nome: "Pancada Estonteante",
		novos: [
			aoUsar(id("fXns1gnQL3Ypgdbd", 0), "Pancada Estonteante", [mudanca("condicao", "add", "desprevenido")], {
				types: ["attack"],
				custo: 2,
				descricao: "Arma corpo a corpo de impacto: se acertar, o alvo fica desprevenido até o fim do seu próximo turno."
			})
		]
	},

	uF4i0h5ylETbTkMV: {
		nome: "Golpe Tempestuoso",
		novos: [
			aoUsar(id("uF4i0h5ylETbTkMV", 0), "Golpe Tempestuoso", [mudanca("condicao", "add", "desprevenido")], {
				types: ["attack"],
				custo: 2,
				descricao: "Ataque corpo a corpo que acertou: a criatura é empurrada 3 m e fica desprevenida por 1 rodada."
			})
		]
	},

	/* ---------------- Bônus que crescem com os PM gastos ---------------- */
	"8GFnmVvCruEKT2Gm": {
		nome: "Oito Nuvens",
		novos: [
			cartao(id("8GFnmVvCruEKT2Gm", 0), "Oito Nuvens", [mudanca("@modificador", "add", 0), mudanca("system.attributes.defesa.bonus", "add", "@modificador")], CENA),
			aoUsar(id("8GFnmVvCruEKT2Gm", 1), "Oito Nuvens: +1 nuvem", [mudanca("@modificador", "add", 1)], { proprio: true, custo: 1, aumenta: true, descricao: "+1 na Defesa por PM (até 8). Cada ataque que erra você dissipa uma nuvem." })
		],
		ajuste: execucao("move")
	},
	nd5eW9SjE0pp3LIj: {
		nome: "Escudo Elemental",
		novos: [
			cartao(id("nd5eW9SjE0pp3LIj", 0), "Escudo Elemental", [mudanca("@modificador", "add", 0), mudanca("system.attributes.defesa.bonus", "add", "@modificador"), mudanca("system.modificadores.pericias.resistencia", "add", "@modificador")], UMA_RODADA),
			aoUsar(id("nd5eW9SjE0pp3LIj", 1), "Escudo Elemental: +1 PM", [mudanca("@modificador", "add", 1)], { proprio: true, custo: 1, aumenta: true, descricao: "+1 na Defesa e nos testes de resistência por PM, por 1 rodada." })
		]
	},

	/* ---------------- Deslocamento ---------------- */
	"3jRMExDnUTOpTRzj": { nome: "Andar pelas Paredes", novos: [passivo(id("3jRMExDnUTOpTRzj", 0), "Andar pelas Paredes (escalada)", [mudanca("system.attributes.movement.climb.base", "override", "@attributes.movement.walk.base")])] },
	lOwy234hgBM5Itbq: igualAoTerrestre("lOwy234hgBM5Itbq", "Escavador", "burrow", "escavação"),
	AZ1r2ZpvUhZjj4Du: igualAoTerrestre("AZ1r2ZpvUhZjj4Du", "Afinidade Elemental (Água)", "swim", "natação"),
	RrNhljH57EXmgRKd: { nome: "Propulsão", novos: [voo("RrNhljH57EXmgRKd", "Propulsão", 12, UMA_RODADA)] },
	WaBjVDfXypUeiddz: { nome: "Asas Insetoides", novos: [cartao(id("WaBjVDfXypUeiddz", 0), "Asas Insetoides (voo)", [mudanca("system.attributes.movement.fly.base", "override", "7.5+(@Tormenta*1.5)")], UMA_RODADA)] },
	lMWZUamBlZ8juEd9: { nome: "Rio Sereno", novos: [cartao(id("lMWZUamBlZ8juEd9", 0), "Rio Sereno (+3 m, com PV de Serenidade dos Kami)", [mudanca("system.attributes.movement.walk.bonus", "add", 3)], CENA)] },
	y5ka6hquh5DSCswi: {
		nome: "Lógica Alcoólica",
		novos: [
			cartao(id("y5ka6hquh5DSCswi", 0), "1) Ataque", [mudanca("system.modificadores.ataque.geral", "add", "2+@Mestreb2")], UMA_RODADA),
			cartao(id("y5ka6hquh5DSCswi", 1), "2) Dano", [mudanca("system.modificadores.dano.geral", "add", "2+@Mestreb2")], UMA_RODADA),
			cartao(id("y5ka6hquh5DSCswi", 2), "3) Deslocamento", [mudanca("system.attributes.movement.walk.bonus", "add", "3+1.5*@Mestreb2")], UMA_RODADA),
			cartao(id("y5ka6hquh5DSCswi", 3), "4) Defesa", [mudanca("system.attributes.defesa.bonus", "add", "2+@Mestreb2")], UMA_RODADA),
			cartao(id("y5ka6hquh5DSCswi", 4), "5) Margem de ameaça desarmado (anote)", [], UMA_RODADA),
			cartao(id("y5ka6hquh5DSCswi", 5), "6) Testes de resistência", [mudanca("system.modificadores.pericias.resistencia", "add", "2+@Mestreb2")], UMA_RODADA)
		]
	},

	/* ---------------- Redução de dano e imunidades ---------------- */
	yn5FJNpTc7dqKopI: { nome: "Desprezar os Covardes", novos: [cartao(id("yn5FJNpTc7dqKopI", 0), "Desprezar os Covardes (RD 5: caído, desprevenido ou flanqueado)", [mudanca("system.tracos.resistencias.dano.bonus", "add", 5)])] },
	IyruBckUUwoXOUJx: { nome: "Pele de Areia", novos: [cartao(id("IyruBckUUwoXOUJx", 0), "Pele de Areia (RD 5)", [mudanca("system.tracos.resistencias.dano.bonus", "add", 5)], UMA_RODADA)] },
	Q8DRjUg5HHZyrfBL: {
		nome: "Aspecto de Kallyadranoch",
		novos: TIPOS_DRAGAO.map(([tipo, rotulo], i) => passivo(id("Q8DRjUg5HHZyrfBL", i), `Aspecto de Kallyadranoch: RD 10 contra ${rotulo}`, [mudanca(`system.tracos.resistencias.${tipo}.bonus`, "add", 10)], { escolha: "tipo" }))
	},
	hyrMxy1zmRDWJbmB: {
		nome: "Manto do Cruzado",
		efeitos: {
			tpVQeMpu7R1uub2U: { system: { changes: [mudanca("system.modificadores.dano.cac", "add", "2d8"), mudanca("system.tracos.resistencias.trevas.imunidade", "override", true)] } }
		}
	},
	E9UJ2GL1fXCivn4K: { nome: "Familiar Falcão", novos: [passivo(id("E9UJ2GL1fXCivn4K", 0), "Familiar Falcão (nunca surpreendido nem desprevenido)", [mudanca("system.tracos.ic.value", "add", "desprevenido"), mudanca("system.tracos.ic.value", "add", "surpreendido")])] },
	n8dRAbS7sfY91fXx: { nome: "Demônio de Areia: Falcão", novos: [passivo(id("n8dRAbS7sfY91fXx", 0), "Demônio de Areia: Falcão (nunca surpreendido nem desprevenido)", [mudanca("system.tracos.ic.value", "add", "desprevenido"), mudanca("system.tracos.ic.value", "add", "surpreendido")])] },

	// O efeito já dava o voo e os atributos; faltava o tamanho Grande.
	tZrRwdPu1KEYcBW5: { nome: "Apoteose do Terceiro", acrescentar: { "9JvB7zpTby02XTEj": [mudanca("system.tracos.tamanho", "override", "gra")] } },

	/* ---------------- Tamanho ---------------- */
	// O texto muda o tamanho e o efeito só trazia os atributos (varredura de 09/12/2026). "custom" com número sobe ou desce
	// categorias por cima da raça (fixes/tamanho-criatura.mjs); a categoria escrita com "override" é a da forma.
	// Forma Selvagem (JdA, druida): a Forma Veloz não muda o tamanho.
	vfR7gweTOfgnna8G: { nome: "Forma Selvagem", acrescentar: { yzkj1cCAxfXp37cN: [mudanca("system.tracos.tamanho", "override", "peq")] } },
	zSJu72QRtptlg4jx: {
		nome: "Forma Selvagem Aprimorada",
		acrescentar: {
			"8gHCIqbA6YxxQRNB": [mudanca("system.tracos.tamanho", "override", "gra")], // Ágil
			ZRO5UKzSqjS0wwoK: [mudanca("system.tracos.tamanho", "override", "gra")], // Feroz
			AwQ59unmhDZEasB3: [mudanca("system.tracos.tamanho", "override", "gra")], // Resistente
			GgdcHArVfMmQL6Qs: [mudanca("system.tracos.tamanho", "override", "min")] // Sorrateira
		}
	},
	YIGCiUvEGskBIfGd: {
		nome: "Forma Selvagem Superior",
		acrescentar: {
			JVW8jYQMJQD5dgzc: [mudanca("system.tracos.tamanho", "override", "gra")], // Ágil
			laxHG7JHzTqwlb7R: [mudanca("system.tracos.tamanho", "override", "eno")], // Feroz
			NCSmyOhkcjmcgTvT: [mudanca("system.tracos.tamanho", "override", "eno")], // Resistente
			T97ebzOuIkAht5Om: [mudanca("system.tracos.tamanho", "override", "min")] // Sorrateira
		}
	},
	// Potência Divina (JdA, divina 3): sobe uma categoria de tamanho, e o equipamento acompanha.
	MbArAZo487Yb3hdl: { nome: "Potência Divina", acrescentar: { CYW1kpakzd0nMIx8: [mudanca("system.tracos.tamanho", "custom", "1")] } },
	// Crescimento Feérico (HdA, duende e sílfide): uma categoria até Grande (1 PM) ou duas até Enorme (3 PM, veterano).
	// O teto vai numa marca do efeito, que o fix de tamanho lê.
	...Object.fromEntries(
		[
			["Pu9M1v0ylxvdDkyf", "Crescimento Feérico (Duende)"],
			["5oFWCuFhF7z4432w", "Crescimento Feérico (Sílfide)"]
		].map(([id, nome]) => [
			id,
			{
				nome,
				efeitos: {
					fzeJCDbXCpYTc3Hg: { flags: { [MODULE_ID]: { tamanhoMaximo: "gra" } } },
					VSWoarnLKKn38CMb: { flags: { [MODULE_ID]: { tamanhoMaximo: "eno" } } }
				},
				acrescentar: {
					fzeJCDbXCpYTc3Hg: [mudanca("system.tracos.tamanho", "custom", "1")],
					VSWoarnLKKn38CMb: [mudanca("system.tracos.tamanho", "custom", "2")]
				}
			}
		])
	),
	// Fúria dos Gigantes (HdA, distinção Gigante Furioso): a opção de uso "Aumenta tamanho em 1 passo" (2 PM, uma vez por
	// categoria) só dava a Força. O sistema só soma uma opção que "aumenta" ao efeito do cartão quando ele já tem a mesma
	// chave: o efeito do cartão ganha o tamanho em 0 (não muda nada), e cada vez marcada na janela soma +1.
	"6C4MUGnDD1BaxNpT": {
		nome: "Fúria dos Gigantes",
		acrescentar: {
			JD26ag0xPD3PFBSH: [mudanca("system.tracos.tamanho", "custom", "1")],
			xCBpuuYcm5Ig1PSF: [mudanca("system.tracos.tamanho", "custom", "0")]
		}
	},

	/* ---------------- PM ---------------- */
	// "Esta herança conta como um poder da Tormenta": o +1 é ela mesma, que não tem a marca de poder da Tormenta.
	B7NtJu97UJyyN0xi: { nome: "Linhagem Rubra Superior", novos: [passivo(id("B7NtJu97UJyyN0xi", 0), "Linhagem Rubra Superior (+4 PM por poder da Tormenta)", [mudanca("system.attributes.pm.bonus.total", "add", "4*(@Tormenta+1)")])] },
	"70rQg3VypKnVzh63": { nome: "Bravata Audaz", novos: [cartao(id("70rQg3VypKnVzh63", 0), "Bravata cumprida (+2 PM por nível de bucaneiro até o fim da aventura)", [mudanca("system.attributes.pm.bonus.total", "add", "2*@nvl.bucaneiro")])] }
};

function contar(stats, regra) {
	if (stats) stats[regra] = (stats[regra] ?? 0) + 1;
}

/** Nome → id, só dos nomes que aparecem uma vez na tabela. */
const POR_NOME = new Map();
for (const [id, { nome }] of Object.entries(PROMESSAS)) POR_NOME.set(nome, POR_NOME.has(nome) ? null : id);

function idDaPromessa(item) {
	if (PROMESSAS[item._id]?.nome === item.name) return item._id;
	const origem = item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";
	const id = origem.match(/^Compendium\.[\w-]+\.[\w-]+\.(?:Item\.)?(\w{16})$/)?.[1];
	if (id) return PROMESSAS[id]?.nome === item.name ? id : null;
	// Magia que um poder deu (Canção dos Mares, Olhar Amedrontador) antes de a concessão gravar a origem: pelo nome.
	if (item.type === "magia" && item.flags?.[MODULE_ID]?.concedida) return POR_NOME.get(item.name) ?? null;
	return null;
}

/** Se o item já recebe automação desta tabela (a das habilidades de criatura não repete a condição). */
export const temPromessa = (item) => Boolean(idDaPromessa(item));

/** Chave livre para a rolagem nova (dano0, dano1…), como o sistema numera. */
function chaveLivre(rolls, tipo) {
	const usadas = new Set(rolls.map((r) => r.key));
	let n = 0;
	while (usadas.has(`${tipo}${n}`)) n++;
	return `${tipo}${n}`;
}

/** @returns {boolean} se mudou algo */
export function corrigirPromessas(item, stats) {
	if (!["poder", "magia"].includes(item?.type)) return false;
	const id = idDaPromessa(item);
	if (!id) return false;
	const entrada = PROMESSAS[id];
	let mudou = false;
	item.effects ??= [];
	for (const ef of item.effects) {
		const patch = entrada.efeitos?.[ef._id];
		if (patch && mesclar(ef, patch)) mudou = true;
	}
	for (const [efId, changes] of Object.entries(entrada.acrescentar ?? {})) {
		const ef = item.effects.find((e) => e._id === efId);
		if (!ef) continue;
		const lista = ((ef.system ??= {}).changes ??= []);
		for (const c of changes) {
			if (lista.some((x) => x.key === c.key && String(x.value) === String(c.value))) continue;
			lista.push(structuredClone(c));
			mudou = true;
		}
	}
	for (const novo of entrada.novos ?? []) {
		if (item.effects.some((e) => e._id === novo._id)) continue;
		item.effects.push({ ...structuredClone(novo), img: novo.img ?? item.img ?? "icons/svg/aura.svg" });
		mudou = true;
	}
	if (entrada.rolagens?.length) {
		const rolls = ((item.system ??= {}).rolls ??= []);
		for (const r of entrada.rolagens) {
			if (rolls.some((x) => x.name === r.name)) continue;
			rolls.push({ ...structuredClone(r), key: chaveLivre(rolls, r.type) });
			mudou = true;
		}
	}
	if (entrada.ajuste?.(item)) mudou = true;
	if (mudou) contar(stats, "promessa");
	return mudou;
}
