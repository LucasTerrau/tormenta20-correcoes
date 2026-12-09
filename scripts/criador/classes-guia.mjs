/**
 * Classes do Guia de NPCs & DBs (Místico, Samurai, Miragem) no formato de CLASSES do criador. Gerado de
 * dev/opcionais/fontes/classes-guia-npcs.json (tabela reconstruída pelo texto das habilidades do compêndio: o livro não
 * está disponível). Só entram nos assistentes quando o compêndio guia-de-npcs-and-dbs está ativo.
 */
export const PACOTE_GUIA = "suplementos-de-arton.guia-de-npcs-and-dbs";
export const CLASSES_GUIA = {
	"mistico": {
		"nome": "Místico",
		"fonte": "Guia de NPCs",
		"pv": {
			"inicial": 16,
			"porNivel": 4
		},
		"pm": {
			"porNivel": 4
		},
		"pericias": {
			"fixas": [
				"mist",
				"vont"
			],
			"escolha": 4,
			"opcoes": [
				"acro",
				"atle",
				"conh",
				"cura",
				"dipl",
				"fort",
				"inic",
				"inti",
				"intu",
				"luta",
				"ofic",
				"perc",
				"pont",
				"reli",
				"sobr"
			]
		},
		"proficiencias": [],
		"magias": {
			"tipo": "arc",
			"atributo": "sab",
			"iniciais": 2,
			"porNivel": {
				"2": 1,
				"4": 1,
				"6": 1,
				"8": 1,
				"10": 1,
				"12": 1,
				"14": 1,
				"16": 1,
				"18": 1,
				"20": 1
			},
			"circulos": {
				"1": 1,
				"6": 2,
				"10": 3,
				"14": 4
			},
			"escolas": null,
			"escolherEscolas": 3,
			"nota": "Magias arcanas de evocação, da escola associada à Afinidade e de uma terceira escola à sua escolha (permanente). O assistente só pede três escolas: marque Evocação e a escola do elemento (água: encantamento; ar: ilusão; fogo: transmutação; luz: abjuração; terra: convocação; trevas: necromancia). 2º círculo no 6º nível, 3º no 10º, 4º no 14º. Começa com Criar Elementos (linha do 1º nível) e mais duas magias de 1º círculo; aprende uma magia de qualquer círculo e escola que possa lançar a cada nível par. Pode lançar vestindo armadura leve sem teste de Misticismo. Soma a Sabedoria nos PM. Afinidade Expandida dá acesso à escola do segundo elemento."
		},
		"devocao": null,
		"nota": "Tabela reconstruída sem o livro, pelo texto das habilidades e poderes do compêndio (ver duvidas). Afinidade: elemento permanente entre água (frio, Diplomacia), ar (eletricidade, Enganação), fogo (fogo, Acrobacia), luz (luz, Cura), terra (ácido, Investigação) e trevas (trevas, Intimidação); RD 5 por círculo de magia que pode lançar contra o tipo do elemento; 1 PM para trocar o tipo de dano de magias de outro elemento. Ataque Elemental gasta até o círculo máximo em PM (+1 no ataque e +1d8 de dano do elemento por PM). 5º nível: Afinidade Concentrada ou Afinidade Expandida. Os poderes de místico estão no pacote guia-de-npcs-and-dbs com subtipo Místico; Manifestações Elementais é o quadro de regras do Pacto Elemental.",
		"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.YmPVLOMnZQcHl9Fg",
		"niveis": {
			"1": [
				{
					"nome": "Afinidade",
					"nota": "o item pergunta o elemento ao entrar na ficha e treina a perícia dele",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.flUx0JnwWQ9GGl5l"
				},
				{
					"nome": "Ataque Elemental",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.UswM7WV0kn6jYXbz"
				},
				{
					"nome": "Magias",
					"detalhe": "1º círculo",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.QR4VOwzf6BmoU9Dg"
				},
				{
					"nome": "Criar Elementos",
					"nota": "magia inicial fixa do texto de Magias (não é habilidade)",
					"uuid": "Compendium.tormenta20.magias.Item.vvVVqYlYER6WpqhM"
				}
			],
			"2": [
				{
					"nome": "Língua Primordial",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.AKUEE2ApoMnCbOBi"
				},
				{
					"poder": true
				}
			],
			"3": [
				{
					"nome": "Tradição Oral",
					"detalhe": "+2",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.Frq9Y6bGMXY8q0qf"
				},
				{
					"poder": true
				}
			],
			"4": [
				{
					"nome": "Sexto Sentido",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.eO5CLDnB6MmDoev3"
				},
				{
					"poder": true
				}
			],
			"5": [
				{
					"nome": "Afinidade Concentrada ou Expandida",
					"escolha": [
						{
							"nome": "Afinidade Concentrada",
							"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.OJ4EhNWm45PRuTsC"
						},
						{
							"nome": "Afinidade Expandida",
							"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.JVl4pgQ2GfQ6u8oS"
						}
					],
					"nota": "linha reconstruída sem o livro: nível e nome prováveis"
				},
				{
					"poder": true
				}
			],
			"6": [
				{
					"nome": "Magias",
					"detalhe": "2º círculo",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.QR4VOwzf6BmoU9Dg"
				},
				{
					"poder": true
				}
			],
			"7": [
				{
					"poder": true
				}
			],
			"8": [
				{
					"poder": true
				}
			],
			"9": [
				{
					"nome": "Tradição Oral",
					"detalhe": "+4",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.Frq9Y6bGMXY8q0qf"
				},
				{
					"poder": true
				}
			],
			"10": [
				{
					"nome": "Magias",
					"detalhe": "3º círculo",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.QR4VOwzf6BmoU9Dg"
				},
				{
					"poder": true
				}
			],
			"11": [
				{
					"poder": true
				}
			],
			"12": [
				{
					"poder": true
				}
			],
			"13": [
				{
					"nome": "Tradição Oral",
					"detalhe": "+6",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.Frq9Y6bGMXY8q0qf"
				},
				{
					"poder": true
				}
			],
			"14": [
				{
					"nome": "Magias",
					"detalhe": "4º círculo",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.QR4VOwzf6BmoU9Dg"
				},
				{
					"poder": true
				}
			],
			"15": [
				{
					"poder": true
				}
			],
			"16": [
				{
					"poder": true
				}
			],
			"17": [
				{
					"poder": true
				}
			],
			"18": [
				{
					"poder": true
				}
			],
			"19": [
				{
					"poder": true
				}
			],
			"20": [
				{
					"nome": "Comunhão Suprema",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.Ko3j2ROOQGKtA9lj"
				},
				{
					"poder": true
				}
			]
		}
	},
	"samurai": {
		"nome": "Samurai",
		"fonte": "Guia de NPCs",
		"pv": {
			"inicial": 20,
			"porNivel": 5
		},
		"pm": {
			"porNivel": 3
		},
		"pericias": {
			"fixas": [
				"fort",
				"luta"
			],
			"escolha": 2,
			"opcoes": [
				"ades",
				"atle",
				"cava",
				"dipl",
				"guer",
				"inic",
				"inti",
				"intu",
				"nobr",
				"ofic",
				"perc",
				"pont",
				"vont"
			]
		},
		"proficiencias": [
			"marciais",
			"pesadas"
		],
		"magias": null,
		"devocao": null,
		"nota": "Tabela reconstruída sem o livro, pelo texto das habilidades e poderes do compêndio (ver duvidas). Arma Ancestral: proficiência em katana e uma katana superior com uma melhoria (até T$ 500); nova melhoria nos níveis 4, 6 e 8; perder a arma tira todos os PM até o dia seguinte. Código do Samurai: violá-lo tira todos os PM até o dia seguinte (o poder Ronin dispensa o código). Grito de Kiai: 2 PM, rola dois dados no ataque corpo a corpo e +1d4 de dano, um passo a cada quatro níveis (1d6 no 5º, 1d8 no 9º, 1d10 no 13º, 1d12 no 17º). Olhar Assustador: +1 em Intimidação e Intuição no 3º, +2 no 9º, +3 no 15º. Arma Espiritual: um encanto no 10º, outro no 12º e outro no 14º. Os poderes de samurai estão no pacote guia-de-npcs-and-dbs com subtipo Samurai.",
		"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.TrxOlOKYiKAqDLQO",
		"niveis": {
			"1": [
				{
					"nome": "Arma Ancestral",
					"detalhe": "1 melhoria",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.pRX3OGsPn7HbNEne"
				},
				{
					"nome": "Código do Samurai",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.johBOsIz1Cth96wa"
				},
				{
					"nome": "Grito de Kiai",
					"detalhe": "+1d4",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.WzadLcDr0BXpna7U"
				}
			],
			"2": [
				{
					"poder": true
				}
			],
			"3": [
				{
					"nome": "Olhar Assustador",
					"detalhe": "+1",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.9sGARcIATZ97qwKz"
				},
				{
					"poder": true
				}
			],
			"4": [
				{
					"nome": "Arma Ancestral",
					"detalhe": "2 melhorias",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.pRX3OGsPn7HbNEne"
				},
				{
					"poder": true
				}
			],
			"5": [
				{
					"nome": "Grito de Kiai",
					"detalhe": "+1d6",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.WzadLcDr0BXpna7U"
				},
				{
					"poder": true
				}
			],
			"6": [
				{
					"nome": "Arma Ancestral",
					"detalhe": "3 melhorias",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.pRX3OGsPn7HbNEne"
				},
				{
					"poder": true
				}
			],
			"7": [
				{
					"poder": true
				}
			],
			"8": [
				{
					"nome": "Arma Ancestral",
					"detalhe": "4 melhorias",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.pRX3OGsPn7HbNEne"
				},
				{
					"poder": true
				}
			],
			"9": [
				{
					"nome": "Grito de Kiai",
					"detalhe": "+1d8",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.WzadLcDr0BXpna7U"
				},
				{
					"nome": "Olhar Assustador",
					"detalhe": "+2",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.9sGARcIATZ97qwKz"
				},
				{
					"poder": true
				}
			],
			"10": [
				{
					"nome": "Arma Espiritual",
					"detalhe": "1 encanto",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.R66PReVgjbuaNqa3"
				},
				{
					"poder": true
				}
			],
			"11": [
				{
					"poder": true
				}
			],
			"12": [
				{
					"nome": "Arma Espiritual",
					"detalhe": "2 encantos",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.R66PReVgjbuaNqa3"
				},
				{
					"poder": true
				}
			],
			"13": [
				{
					"nome": "Grito de Kiai",
					"detalhe": "+1d10",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.WzadLcDr0BXpna7U"
				},
				{
					"poder": true
				}
			],
			"14": [
				{
					"nome": "Arma Espiritual",
					"detalhe": "3 encantos",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.R66PReVgjbuaNqa3"
				},
				{
					"poder": true
				}
			],
			"15": [
				{
					"nome": "Olhar Assustador",
					"detalhe": "+3",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.9sGARcIATZ97qwKz"
				},
				{
					"poder": true
				}
			],
			"16": [
				{
					"poder": true
				}
			],
			"17": [
				{
					"nome": "Grito de Kiai",
					"detalhe": "+1d12",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.WzadLcDr0BXpna7U"
				},
				{
					"poder": true
				}
			],
			"18": [
				{
					"poder": true
				}
			],
			"19": [
				{
					"poder": true
				}
			],
			"20": [
				{
					"nome": "Shogun",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.atxIPGkyTZHA4Qlm"
				},
				{
					"poder": true
				}
			]
		}
	},
	"miragem": {
		"nome": "Miragem",
		"fonte": "Guia de NPCs",
		"pv": {
			"inicial": 16,
			"porNivel": 4
		},
		"pm": {
			"porNivel": 3
		},
		"pericias": {
			"fixas": [
				[
					"luta",
					"pont"
				],
				"furt"
			],
			"escolha": 4,
			"opcoes": [
				"acro",
				"ades",
				"atle",
				"cava",
				"fort",
				"inic",
				"inti",
				"intu",
				"luta",
				"ofic",
				"perc",
				"pont",
				"refl",
				"sobr",
				"vont"
			]
		},
		"proficiencias": [
			"marciais"
		],
		"magias": null,
		"devocao": null,
		"nota": "Tabela reconstruída sem o livro, pelo texto das habilidades e poderes do compêndio (ver duvidas). Dança da Areia: 2 PM, +1d4 de dano contra alvos em alcance curto até o fim da cena; a cada quatro níveis pode gastar +1 PM para subir o dado (1d6 no 5º, 1d8 no 9º, 1d10 no 13º, 1d12 no 17º); termina se passar uma rodada sem percorrer 6m sem repetir espaço; não funciona de armadura pesada nem imóvel. Cortina de Poeira (5º) e Corpo de Areia (20º) são usadas durante a dança. Demônio de Areia é poder de miragem no molde do Familiar do arcanista: as formas Coiote, Escorpião, Falcão, Raposa e Urubu são poderes com subtipo Miragem; a forma Serpente está no compêndio como habilidade sem subtipo e não aparece na lista de poderes. Os poderes de miragem estão no pacote guia-de-npcs-and-dbs com subtipo Miragem (Instinto Guerrilheiro com 'MIragem').",
		"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.yqOVHwKPmgVbcvHy",
		"niveis": {
			"1": [
				{
					"nome": "Dança da Areia",
					"detalhe": "+1d4",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.7ScBGULKXwiavQxp"
				},
				{
					"nome": "Movimento Furtivo",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.Nurn8HtLO4tV2pJ7"
				}
			],
			"2": [
				{
					"poder": true
				}
			],
			"3": [
				{
					"nome": "Investida Acrobática",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.j1qpgYGRTd6nV8CL"
				},
				{
					"poder": true
				}
			],
			"4": [
				{
					"poder": true
				}
			],
			"5": [
				{
					"nome": "Cortina de Poeira",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.YnaNBs5mL2KtsfBl"
				},
				{
					"nome": "Dança da Areia",
					"detalhe": "+1d6",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.7ScBGULKXwiavQxp"
				},
				{
					"poder": true
				}
			],
			"6": [
				{
					"poder": true
				}
			],
			"7": [
				{
					"nome": "Guerrilheiro das Dunas",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.d2uNOIdpQjan0vgC"
				},
				{
					"poder": true
				}
			],
			"8": [
				{
					"poder": true
				}
			],
			"9": [
				{
					"nome": "Mergulho Terrestre",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.0pPScaFjBjB264JO"
				},
				{
					"nome": "Dança da Areia",
					"detalhe": "+1d8",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.7ScBGULKXwiavQxp"
				},
				{
					"poder": true
				}
			],
			"10": [
				{
					"poder": true
				}
			],
			"11": [
				{
					"poder": true
				}
			],
			"12": [
				{
					"poder": true
				}
			],
			"13": [
				{
					"nome": "Dança da Areia",
					"detalhe": "+1d10",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.7ScBGULKXwiavQxp"
				},
				{
					"poder": true
				}
			],
			"14": [
				{
					"poder": true
				}
			],
			"15": [
				{
					"poder": true
				}
			],
			"16": [
				{
					"poder": true
				}
			],
			"17": [
				{
					"nome": "Dança da Areia",
					"detalhe": "+1d12",
					"melhora": true,
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.7ScBGULKXwiavQxp"
				},
				{
					"poder": true
				}
			],
			"18": [
				{
					"poder": true
				}
			],
			"19": [
				{
					"poder": true
				}
			],
			"20": [
				{
					"nome": "Corpo de Areia",
					"uuid": "Compendium.suplementos-de-arton.guia-de-npcs-and-dbs.Item.WCdciCcUFnRyB0Uo"
				},
				{
					"poder": true
				}
			]
		}
	}
};
