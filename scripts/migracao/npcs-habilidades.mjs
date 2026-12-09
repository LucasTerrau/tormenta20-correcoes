/**
 * Gerado por dev/gerar-npcs-habilidades.cjs. Não editar à mão.
 * Habilidades de criatura do Bestiário de Arton e das Ameaças que impõem condição, causam dano ou pedem resistência e
 * vinham sem efeito nem rolagem. "efeitos": condição no cartão (c) e duração (d: "1r" = 1 rodada, "cena", ou a fórmula
 * de rodadas que o cartão rola ao sair); "rolagens": dano, perda de PV ou teste; "resistencia": o texto que o cartão
 * mostra (a CD sai do texto da habilidade); "opcoes": dano a mais na janela de uso das armas listadas.
 */
export const HABILIDADES = {
	"1JaWcThkAJJbWpc5": {
		"nome": "Centurião",
		"itens": {
			"DhUjI0vCJiWPbLiu": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"1Yl1PKy9thoOpkEo": {
		"nome": "Rhayrivel",
		"itens": {
			"A14HB7VoMMO8P1cZ": {
				"nome": "Talho Atroz",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"20ud63GjgAhD1KFf": {
		"nome": "Asa-Assassina",
		"itens": {
			"hmOAkm8qr7tEPbP1": {
				"nome": "Asas Mortais",
				"efeitos": [
					{
						"c": "inconsciente",
						"d": "cena"
					},
					{
						"c": "sangrando",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"2pkP0cRmNK8xQfuX": {
		"nome": "Soldado Blindado",
		"itens": {
			"jOE0i7SNLtJ8hrTy": {
				"nome": "Prontidão",
				"efeitos": [
					{
						"c": "imovel",
						"d": "1r"
					}
				]
			}
		}
	},
	"2QUeGSylYCqrwWYD": {
		"nome": "Devorador de Medos",
		"itens": {
			"3y8CLyOl0BLCULkv": {
				"nome": "Apavorar",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					},
					{
						"c": "apavorado",
						"d": "1d4"
					}
				],
				"rolagens": [
					{
						"nome": "Intimidação (oposto pela Vontade)",
						"formula": "1d20 + @pericias.inti.value",
						"tipo": "",
						"type": "formula"
					}
				],
				"resistencia": "Vontade evita"
			}
		}
	},
	"37PIlmrpkWhMwtHR": {
		"nome": "Acólito de Kally",
		"itens": {
			"U5e06iqx9XcKaAUq": {
				"nome": "Aura de Medo",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"46FZPBAcskzGvsIT": {
		"nome": "Sahuagin Metamorfo",
		"itens": {
			"cGh5uJxO9rxMZZ0S": {
				"nome": "Corpo Salino",
				"efeitos": [
					{
						"c": "fatigado",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"4W1cowdpLQRcyjbz": {
		"nome": "Slark",
		"itens": {
			"9GI3TW4HXPXQguob": {
				"nome": "Saliva",
				"efeitos": [
					{
						"c": "cego",
						"d": "1r"
					}
				],
				"resistencia": "Reflexos evita"
			},
			"P8xTbFdtjRlXQyM0": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"5a90gnZuSAxMKvkp": {
		"nome": "Trog Anão Eremita",
		"itens": {
			"cLA1LUdR0TUrFlhp": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"5jdSfZjvbjp0WXUp": {
		"nome": "Capivara",
		"itens": {
			"bkG50HTPBrlcEkOU": {
				"nome": "Fedorentina",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d4"
					}
				]
			}
		}
	},
	"5RiPrMjnM3P1ajoG": {
		"nome": "Urso Panda",
		"itens": {
			"AdtFnqRnNZPgce2c": {
				"nome": "Rolamento Defensivo",
				"efeitos": [
					{
						"c": "caido",
						"d": "cena"
					}
				]
			}
		}
	},
	"6L8Y8QbOBoGWd5Lc": {
		"nome": "Kishinauros",
		"itens": {
			"oN95XrbBuopr6ib1": {
				"nome": "Células de Resfriamento",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude reduz à metade"
			}
		}
	},
	"6Yt7ITBcNg9P6HO4": {
		"nome": "Capitão Pirata",
		"itens": {
			"DEIkf8EbJSWsBjQN": {
				"nome": "Terror dos Mares",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade reduz"
			}
		}
	},
	"7HB2oloRHQeTptMd": {
		"nome": "Kobold Bruto",
		"itens": {
			"tq5Fd82uCgh3Sy39": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"7mnCbWPNinbZpRwe": {
		"nome": "Otyugh",
		"itens": {
			"2jAFRi5slDkBt8rw": {
				"nome": "Constrição",
				"rolagens": [
					{
						"nome": "Constrição",
						"formula": "1d8+9",
						"tipo": "impacto",
						"type": "dano"
					}
				]
			}
		}
	},
	"7vrne1SjF205tXlN": {
		"nome": "Otyugh",
		"itens": {
			"2jAFRi5slDkBt8rw": {
				"nome": "Constrição",
				"rolagens": [
					{
						"nome": "Constrição",
						"formula": "1d8+9",
						"tipo": "impacto",
						"type": "dano"
					}
				]
			}
		}
	},
	"80PcVRG01HCtaQv0": {
		"nome": "Devorador de Medos",
		"itens": {
			"3y8CLyOl0BLCULkv": {
				"nome": "Apavorar",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					},
					{
						"c": "apavorado",
						"d": "1d4"
					}
				],
				"rolagens": [
					{
						"nome": "Intimidação (oposto pela Vontade)",
						"formula": "1d20 + @pericias.inti.value",
						"tipo": "",
						"type": "formula"
					}
				],
				"resistencia": "Vontade evita"
			}
		}
	},
	"8uboMeY1udAgxsRa": {
		"nome": "Trog",
		"itens": {
			"nU3X63uU1XCuR2Il": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"9bYO9905k08yCTy2": {
		"nome": "Brontotério",
		"itens": {
			"ZoChzXh28f0yVvBL": {
				"nome": "Besta Trovão",
				"efeitos": [
					{
						"c": "surdo",
						"d": "1d4"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"9GWawiEnWwP0eeqD": {
		"nome": "Senhor do Gigante Rubro Forma Inicial",
		"itens": {
			"DBYCIe7gfosr4wmS": {
				"nome": "Desembarcar",
				"efeitos": [
					{
						"c": "fraco",
						"d": "cena"
					}
				]
			}
		}
	},
	"9uFqIJP8zJj2TMjr": {
		"nome": "Capanga Minotauro",
		"itens": {
			"FCDQByDeXavvfBlO": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"Ac1nQ4BV8Cq08LoY": {
		"nome": "Vampiro",
		"itens": {
			"mZck2eUTP7KO1ZmU": {
				"nome": "Dominação Vampírica",
				"efeitos": [
					{
						"c": "confuso",
						"d": "cena"
					},
					{
						"c": "enfeiticado",
						"d": "cena"
					},
					{
						"c": "fascinado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade evita"
			},
			"0ADQhYISqIwurOzM": {
				"nome": "Sensibilidade ao Sol",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				],
				"rolagens": [
					{
						"nome": "Perda de vida por rodada ao sol",
						"formula": "6d6",
						"tipo": "perda",
						"type": "dano"
					}
				]
			}
		}
	},
	"AETlEAsvAuwY18P2": {
		"nome": "Centurião de Elite",
		"itens": {
			"LBQEj63dq9E4fTJk": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"afuYDDiajIzwWIKi": {
		"nome": "Lefeu, Ezzayn (Esquadrão Veridak)",
		"itens": {
			"D2R3tNAFtPDKblP7": {
				"nome": "Subjugar",
				"rolagens": [
					{
						"nome": "Derrubar",
						"formula": "1d20 + 54",
						"tipo": "",
						"type": "formula"
					},
					{
						"nome": "Quem perde por 5 ou mais",
						"formula": "8d8",
						"tipo": "corte",
						"type": "dano"
					}
				]
			}
		}
	},
	"agZm3qZdWr6hqBqs": {
		"nome": "Jhumariel",
		"itens": {
			"3dD3xYVEaY7nO8H9": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"BePQjxjZfRjvYTve": {
		"nome": "Trog Anão Bruto",
		"itens": {
			"l4w15FriyPUOV6wU": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"Bf2yN27P0bfvDXYU": {
		"nome": "Alto Clérigo de Kally",
		"itens": {
			"C6ZLM4QDxlIfZGkv": {
				"nome": "Aura de Medo",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"BsgUpNUwDm6rCgcp": {
		"nome": "Jiboia",
		"itens": {
			"CAw3IUuIWLjtk0vX": {
				"nome": "Constrição",
				"rolagens": [
					{
						"nome": "Constrição",
						"formula": "2d6+4",
						"tipo": "impacto",
						"type": "dano"
					}
				]
			}
		}
	},
	"Bw5eYwcr3mR3wqAy": {
		"nome": "Capitão Afogado",
		"itens": {
			"rZzqEjFkri1XgTGT": {
				"nome": "Aura de Afogamento",
				"efeitos": [
					{
						"c": "inconsciente",
						"d": "cena"
					}
				],
				"rolagens": [
					{
						"nome": "Perda de vida por rodada afogado",
						"formula": "1d6",
						"tipo": "perda",
						"type": "dano"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"CQdsVabLpEENP7CU": {
		"nome": "Minauro Ladino",
		"itens": {
			"slnIvm012SlGQywX": {
				"nome": "Bombardeiro Veloz",
				"rolagens": [
					{
						"nome": "Bomba",
						"formula": "6d6",
						"tipo": "impacto",
						"type": "dano"
					}
				],
				"resistencia": "Reflexos reduz à metade"
			}
		}
	},
	"CVaEudjfp2y6v11I": {
		"nome": "Orc Rei",
		"itens": {
			"RfndXW8utNEvph9R": {
				"nome": "Estocada Atroz",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"d5Im71VWcxIz9xKM": {
		"nome": "Vampiro",
		"itens": {
			"mZck2eUTP7KO1ZmU": {
				"nome": "Dominação Vampírica",
				"efeitos": [
					{
						"c": "confuso",
						"d": "cena"
					},
					{
						"c": "enfeiticado",
						"d": "cena"
					},
					{
						"c": "fascinado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade evita"
			},
			"0ADQhYISqIwurOzM": {
				"nome": "Sensibilidade ao Sol",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				],
				"rolagens": [
					{
						"nome": "Perda de vida por rodada ao sol",
						"formula": "6d6",
						"tipo": "perda",
						"type": "dano"
					}
				]
			}
		}
	},
	"DqWqH8SpyU8rYkii": {
		"nome": "Aucharai",
		"itens": {
			"RaWpoxGXbtpbB30l": {
				"nome": "Escurecer Olhos",
				"efeitos": [
					{
						"c": "cego",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude reduz"
			}
		}
	},
	"E7FbnaZLe97rm9gB": {
		"nome": "Esmagador Coletivo",
		"itens": {
			"SQOmZphgZOubPAga": {
				"nome": "Forma Horrenda",
				"efeitos": [
					{
						"c": "apavorado",
						"d": "1d4"
					},
					{
						"c": "abalado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade reduz"
			},
			"S0vBq4Z442dmUHL6": {
				"nome": "Pancada Estonteante",
				"efeitos": [
					{
						"c": "atordoado",
						"d": "1r"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"EbQxIzvhxwC3klcz": {
		"nome": "Estirge",
		"itens": {
			"TRwLdeJep8KzZfAh": {
				"nome": "Sangrar",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				]
			}
		}
	},
	"edsq9pEo6hq4Vj4Y": {
		"nome": "Súcubo",
		"itens": {
			"NKHdc22NRVnHiqL1": {
				"nome": "Beijo Drenante",
				"efeitos": [
					{
						"c": "enfeiticado",
						"d": "cena"
					},
					{
						"c": "frustrado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade evita"
			}
		}
	},
	"elPUCEkoeeczo7nQ": {
		"nome": "Cocatriz",
		"itens": {
			"A22RotrAysSmFV8K": {
				"nome": "Bicada Petrificante",
				"efeitos": [
					{
						"c": "lento",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"eLrmCwG1hjy8rZpe": {
		"nome": "Lefeu, Ezzayn (Cavalaria Hurobakk)",
		"itens": {
			"D2R3tNAFtPDKblP7": {
				"nome": "Subjugar",
				"rolagens": [
					{
						"nome": "Derrubar",
						"formula": "1d20 + 54",
						"tipo": "",
						"type": "formula"
					},
					{
						"nome": "Quem perde por 5 ou mais",
						"formula": "8d8",
						"tipo": "corte",
						"type": "dano"
					}
				]
			}
		}
	},
	"ewqgrRe5lzqjvY6Z": {
		"nome": "Lefeu, Ezzayn",
		"itens": {
			"D2R3tNAFtPDKblP7": {
				"nome": "Subjugar",
				"rolagens": [
					{
						"nome": "Derrubar",
						"formula": "1d20 + 54",
						"tipo": "",
						"type": "formula"
					},
					{
						"nome": "Quem perde por 5 ou mais",
						"formula": "8d8",
						"tipo": "corte",
						"type": "dano"
					}
				]
			}
		}
	},
	"EXCiDoxJ7lUoKYVW": {
		"nome": "Diabrete Negociante",
		"itens": {
			"6wIweyBuzpP5Ykic": {
				"nome": "Confundir",
				"efeitos": [
					{
						"c": "confuso",
						"d": "cena"
					}
				],
				"resistencia": "Vontade evita"
			}
		}
	},
	"FF9PpLugg4L34Jh1": {
		"nome": "Besouro Aberrante",
		"itens": {
			"7uea1a24gB2hD6W3": {
				"nome": "Jato de Ácido",
				"rolagens": [
					{
						"nome": "Jato de ácido",
						"formula": "10d8+20",
						"tipo": "acido",
						"type": "dano"
					}
				],
				"resistencia": "Reflexos reduz à metade"
			},
			"9Tvji8APEDib4fYm": {
				"nome": "Passar por Cima",
				"rolagens": [
					{
						"nome": "Atropelar",
						"formula": "10d12+50",
						"tipo": "impacto",
						"type": "dano"
					}
				],
				"resistencia": "Reflexos reduz à metade"
			}
		}
	},
	"FGGNKO6nS2IEHawQ": {
		"nome": "Lobo do Mar",
		"itens": {
			"Pmq0eMF6D4SSiBVZ": {
				"nome": "Truque do Convés",
				"efeitos": [
					{
						"c": "desprevenido",
						"d": "1r"
					}
				],
				"resistencia": "Vontade evita"
			}
		}
	},
	"fIrH3HbeQAtDaxlW": {
		"nome": "Sucuri",
		"itens": {
			"0K87us63QFoUg1NO": {
				"nome": "Constrição",
				"rolagens": [
					{
						"nome": "Constrição",
						"formula": "4d6+14",
						"tipo": "impacto",
						"type": "dano"
					}
				]
			}
		}
	},
	"fTDelTR1jOpFl69L": {
		"nome": "Hobgoblin Atirador",
		"itens": {
			"Q8eDaGSGAn16sOAU": {
				"nome": "Lança de Fogo",
				"opcoes": [
					{
						"nome": "Lança de Fogo: alvo adjacente (+1d8)",
						"dano": "1d8",
						"armas": [
							"Lança de Fogo"
						]
					},
					{
						"nome": "Lança de Fogo: disparo no corpo a corpo (+2d8)",
						"dano": "2d8",
						"armas": [
							"Lança de Fogo"
						]
					}
				]
			}
		}
	},
	"g9zOEnYNR7AItlbY": {
		"nome": "Enxame Infernal",
		"itens": {
			"rrWyLbiQFiUpFMxV": {
				"nome": "Zumbido Repugnante",
				"efeitos": [
					{
						"c": "alquebrado",
						"d": "cena"
					},
					{
						"c": "surdo",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"Gc5ZED1Dw60SGxjb": {
		"nome": "Jhumariel",
		"itens": {
			"IrjJgOlFsqLqPu04": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"ggUJFh7uWKoVInVd": {
		"nome": "Gatuno Mestre",
		"itens": {
			"ibL6KzOeVgDsszAT": {
				"nome": "Pancada na Cabeça",
				"efeitos": [
					{
						"c": "inconsciente",
						"d": "cena"
					},
					{
						"c": "caido",
						"d": "cena"
					},
					{
						"c": "exausto",
						"d": "1r"
					},
					{
						"c": "fatigado",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude reduz"
			}
		}
	},
	"GHDHYGUqaJ6zEwgr": {
		"nome": "Gambá",
		"itens": {
			"Lf6G4BDY4TMiuDy1": {
				"nome": "Almíscar Fedorento",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d4"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"GjWh5AwsMRMx8yN2": {
		"nome": "Sucuri",
		"itens": {
			"0K87us63QFoUg1NO": {
				"nome": "Constrição",
				"rolagens": [
					{
						"nome": "Constrição",
						"formula": "4d6+14",
						"tipo": "impacto",
						"type": "dano"
					}
				]
			}
		}
	},
	"GOtPlbhmFRite9aa": {
		"nome": "Enxame Estirge",
		"itens": {
			"fJV27L5PzRvxKHrI": {
				"nome": "Enxame",
				"rolagens": [
					{
						"nome": "Enxame",
						"formula": "1d6",
						"tipo": "perfuracao",
						"type": "dano"
					}
				]
			},
			"8XZkDsMQkDcZVbsT": {
				"nome": "Sangrar",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"hbm2HIthTL7qY9ZT": {
		"nome": "Diabrete",
		"itens": {
			"B5pxTj2GpoPk1Qil": {
				"nome": "Veneno",
				"rolagens": [
					{
						"nome": "Perda de vida (veneno)",
						"formula": "1d12",
						"tipo": "perda",
						"type": "dano"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"HS7RjPi1PNACtHCt": {
		"nome": "Jiboia",
		"itens": {
			"CAw3IUuIWLjtk0vX": {
				"nome": "Constrição",
				"rolagens": [
					{
						"nome": "Constrição",
						"formula": "2d6+4",
						"tipo": "impacto",
						"type": "dano"
					}
				]
			}
		}
	},
	"HVf3gTV0B9v64RnO": {
		"nome": "Trog Rei dos Túneis",
		"itens": {
			"Dyx6bvGgp05FAkcE": {
				"nome": "Terror dos Túneis",
				"efeitos": [
					{
						"c": "apavorado",
						"d": "1r"
					},
					{
						"c": "abalado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade reduz"
			},
			"Kg2StDl3T0Rd98ND": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"iCwFxLaDrpZvMFBv": {
		"nome": "Cardume de Selakos",
		"itens": {
			"oWXlAU0ehAnBp7bt": {
				"nome": "Frenesi Mortal",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				]
			}
		}
	},
	"IjSZVvo0xnNYwVCx": {
		"nome": "Patrulha Kobold",
		"itens": {
			"KUxGiojWm9cobE7a": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"IumrBgCWcsU4E38u": {
		"nome": "Legionário Insano",
		"itens": {
			"BVtBU3CxGgrAqAAi": {
				"nome": "Olhar Desesperador",
				"efeitos": [
					{
						"c": "apavorado",
						"d": "1r"
					},
					{
						"c": "abalado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade reduz"
			},
			"HNPO7AtsaNclT82P": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"J2sPoIhcjBlSnI89": {
		"nome": "Gladiador Táurico",
		"itens": {
			"x0VkMbPGCAjLgNRs": {
				"nome": "Sangue e Areia",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				]
			}
		}
	},
	"J7FU88988b8PL2Qt": {
		"nome": "Estouro de Fúrias de Tauron",
		"itens": {
			"vKtuGVDGE9tdjsc9": {
				"nome": "Apagar a Chama",
				"efeitos": [
					{
						"c": "debilitado",
						"d": "1r"
					},
					{
						"c": "lento",
						"d": "1r"
					}
				]
			},
			"FnbjWw9OD2RmOEhq": {
				"nome": "Chamas Espectrais",
				"efeitos": [
					{
						"c": "desprevenido",
						"d": "1r"
					},
					{
						"c": "emchamas",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"kH53miixa6VVJDQo": {
		"nome": "Legionário",
		"itens": {
			"NJWMHid11KqaNrKZ": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"KyvdVkhyKDTfP7vU": {
		"nome": "Thuwarokk",
		"itens": {
			"7uea1a24gB2hD6W3": {
				"nome": "Jato de Ácido",
				"rolagens": [
					{
						"nome": "Jato de ácido",
						"formula": "10d8+20",
						"tipo": "acido",
						"type": "dano"
					}
				],
				"resistencia": "Reflexos reduz à metade"
			},
			"9Tvji8APEDib4fYm": {
				"nome": "Passar por Cima",
				"rolagens": [
					{
						"nome": "Atropelar",
						"formula": "10d12+50",
						"tipo": "impacto",
						"type": "dano"
					}
				],
				"resistencia": "Reflexos reduz à metade"
			}
		}
	},
	"lZoYBdLq2eT5oNl6": {
		"nome": "Tigre",
		"itens": {
			"6x7fsGZZM68jAu1u": {
				"nome": "Rugido Paralisante",
				"efeitos": [
					{
						"c": "imovel",
						"d": "1r"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"M8G9acDvskJUP2Nx": {
		"nome": "Kobold Explosivo",
		"itens": {
			"cfQqURkbx4VMFhYZ": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"MHPNYNY2NP1Oe4U1": {
		"nome": "Centauro Xamã de Megalokk",
		"itens": {
			"7ovHWp6HyAICgzeb": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"MKKB4eECVXAjyvRy": {
		"nome": "Aparição",
		"itens": {
			"xVcHOhhXtFzMhU81": {
				"nome": "Vulnerabilidade à Luz do Dia",
				"efeitos": [
					{
						"c": "debilitado",
						"d": "cena"
					}
				]
			}
		}
	},
	"MMevQx73yacz50Ex": {
		"nome": "Clérigo de Kally",
		"itens": {
			"bO4wEUopx1F2IwX7": {
				"nome": "Aura de Medo",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"Ncf7s0uBGWQgK1Ox": {
		"nome": "Ceratops Chefe da Tribo",
		"itens": {
			"RTEL4iGgur7DqISn": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"NSRlcPca0y6NXfpI": {
		"nome": "Instrumento Divino",
		"itens": {
			"LWN7eQPBC1XxTgoP": {
				"nome": "Aura Sagrada",
				"efeitos": [
					{
						"c": "atordoado",
						"d": "1r"
					}
				],
				"resistencia": "Vontade evita"
			}
		}
	},
	"O4TcJaZO5ZOdhoY2": {
		"nome": "Centauro Chefe",
		"itens": {
			"7eXjmVQ43vrZwU8Y": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"o5pux7ssykk90QCE": {
		"nome": "Sahuagin Predador",
		"itens": {
			"T9IoviAMqsShpTYJ": {
				"nome": "Corpo Salino",
				"efeitos": [
					{
						"c": "fatigado",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"OriyitWKzU1uvXQs": {
		"nome": "Cocatriz-Real",
		"itens": {
			"aKI7wVVfDBsm9R3F": {
				"nome": "Bicada Petrificante",
				"efeitos": [
					{
						"c": "lento",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"PKV52S6whfV6H0aE": {
		"nome": "Kappa Brigão",
		"itens": {
			"ckxzarN8twNPA0C8": {
				"nome": "Tigela D’água",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "cena"
					}
				]
			}
		}
	},
	"PuanBjcYJh4cKDzH": {
		"nome": "Afogado",
		"itens": {
			"irEhIjjbmNva8FvG": {
				"nome": "Aura de Afogamento",
				"efeitos": [
					{
						"c": "inconsciente",
						"d": "cena"
					}
				],
				"rolagens": [
					{
						"nome": "Perda de vida por rodada afogado",
						"formula": "1d6",
						"tipo": "perda",
						"type": "dano"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"Pvowpv97t5w0XQ3P": {
		"nome": "Hallus’tir",
		"itens": {
			"czqnjW33UVavuMhk": {
				"nome": "Olho da Tempestade",
				"efeitos": [
					{
						"c": "atordoado",
						"d": "1r"
					}
				]
			}
		}
	},
	"QNAk85iTPXDG8AKb": {
		"nome": "Trog Combatente",
		"itens": {
			"vGrHdvu8TjvV6yTF": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"QNkzLXdsXWppeUUp": {
		"nome": "Harpia Saqueadora",
		"itens": {
			"nXgN9TaDN1xEwEv0": {
				"nome": "Grito Aterrorizante",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"rUt3QVqY96mvNkhR": {
		"nome": "Trog",
		"itens": {
			"nU3X63uU1XCuR2Il": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"S4L39xonu4LrxQkt": {
		"nome": "Elfo-do-Mar Chefe",
		"itens": {
			"3zPOhF7injBPjL4L": {
				"nome": "Ginete de Selako",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				]
			}
		}
	},
	"SRbMWxA9SQLAdykW": {
		"nome": "Ceratops Guerreiro",
		"itens": {
			"9DhpQDPCtlKwx963": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"uDuJ2jBMUfVJc6mF": {
		"nome": "Nuvem de Estirges",
		"itens": {
			"1kqg1ZvWtdveO2i1": {
				"nome": "Sangrar",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			},
			"nk8hF5Rf5zvs3cXf": {
				"nome": "Zumbido Atordoante",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					},
					{
						"c": "surdo",
						"d": "cena"
					}
				]
			}
		}
	},
	"UjHctIYwdJQkaYR0": {
		"nome": "Soldado Mecânico",
		"itens": {
			"P1axb4Gk4KOaM6l3": {
				"nome": "Movido a Vapor",
				"efeitos": [
					{
						"c": "lento",
						"d": "1r"
					}
				]
			}
		}
	},
	"uQ0Q2VLKaPGbRN3i": {
		"nome": "Gatuno",
		"itens": {
			"aocNzw54cY7DGahk": {
				"nome": "Pancada na Cabeça",
				"efeitos": [
					{
						"c": "inconsciente",
						"d": "cena"
					},
					{
						"c": "caido",
						"d": "cena"
					},
					{
						"c": "exausto",
						"d": "1r"
					},
					{
						"c": "fatigado",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude reduz"
			}
		}
	},
	"UqUrwMA8jvL7R7yH": {
		"nome": "Chapéu-Preto",
		"itens": {
			"XZ2B0TYc7nLzLuc2": {
				"nome": "Reputação",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				],
				"resistencia": "Vontade evita"
			},
			"qDj0oGSCcPK83Vc5": {
				"nome": "Tiro à Traição",
				"opcoes": [
					{
						"nome": "Tiro à Traição: alvo desprevenido (+6d6; +5 na margem de ameaça)",
						"dano": "6d6",
						"armas": [
							"Pistola Formidável"
						]
					}
				]
			}
		}
	},
	"ur6t2CtUAmQz4d91": {
		"nome": "Kobold Xamã",
		"itens": {
			"vxLlzeYZcVWrJhTV": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"uuZe1vqkVr6zu1ZN": {
		"nome": "Raposa Bucaneira",
		"itens": {
			"kmmbmHnpxcpDC7de": {
				"nome": "Pistola-Punhal",
				"opcoes": [
					{
						"nome": "Pistola-Punhal: disparo no corpo a corpo (+2d6)",
						"dano": "2d6[perfuracao]",
						"armas": [
							"Pistola-Punhal"
						]
					}
				]
			}
		}
	},
	"vny7e88iv83o6vni": {
		"nome": "Companhia Blindada de Elite",
		"itens": {
			"C5iaxFA2N2Qbj1Oj": {
				"nome": "Prontidão",
				"efeitos": [
					{
						"c": "imovel",
						"d": "1r"
					}
				]
			}
		}
	},
	"W6ErWWznqLIstYQn": {
		"nome": "Kobold Patrulheiro",
		"itens": {
			"0DXqSUaAUhBnrsW4": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"WcJuT6rSfdX2pefi": {
		"nome": "Governador Corrupto",
		"itens": {
			"HSlgW3qiYxBZ4Opr": {
				"nome": "Deliberação Desnorteante",
				"efeitos": [
					{
						"c": "pasmo",
						"d": "1r"
					},
					{
						"c": "desprevenido",
						"d": "cena"
					}
				],
				"resistencia": "Vontade anula"
			},
			"QJ9kplYTkURtEb4q": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"WHcqw0stdHN8tR14": {
		"nome": "Senhor do Gigante Rubro Forma Final",
		"itens": {
			"ROrrLFnAM8URtVlu": {
				"nome": "Armamento Rubro",
				"efeitos": [
					{
						"c": "sangrando",
						"d": "cena"
					},
					{
						"c": "fraco",
						"d": "cena"
					},
					{
						"c": "debilitado",
						"d": "cena"
					}
				]
			}
		}
	},
	"x0zoim2JeB4bTFBq": {
		"nome": "Fúria de Tauron",
		"itens": {
			"KtXqf5zdIiEer0xi": {
				"nome": "Chamas Espectrais",
				"efeitos": [
					{
						"c": "desprevenido",
						"d": "1r"
					},
					{
						"c": "emchamas",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			},
			"J9WGfx6w5nmG2jLy": {
				"nome": "Apagar a Chama",
				"efeitos": [
					{
						"c": "debilitado",
						"d": "1r"
					},
					{
						"c": "lento",
						"d": "1r"
					}
				]
			}
		}
	},
	"X7GSfmZtWoFq3BIG": {
		"nome": "Namasqall",
		"itens": {
			"i9rtshzc7qa9Dt7Z": {
				"nome": "Olho da Tempestade",
				"efeitos": [
					{
						"c": "atordoado",
						"d": "1r"
					}
				]
			}
		}
	},
	"xn8hAbcfYGtIEbkN": {
		"nome": "Brawar",
		"itens": {
			"bitSzRa7jmDs4W8Z": {
				"nome": "Pisotear",
				"efeitos": [
					{
						"c": "caido",
						"d": "cena"
					}
				],
				"rolagens": [
					{
						"nome": "Onda de choque",
						"formula": "15d10",
						"tipo": "impacto",
						"type": "dano"
					}
				],
				"resistencia": "Reflexos reduz à metade"
			}
		}
	},
	"XobSx2jjWpcc4Y4d": {
		"nome": "Kappa Yokozuna",
		"itens": {
			"wANnTd7JKpzz5BQ2": {
				"nome": "Tigela D’água",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "cena"
					}
				]
			}
		}
	},
	"xsx0SHWS66Bhwgdd": {
		"nome": "Aparição",
		"itens": {
			"xVcHOhhXtFzMhU81": {
				"nome": "Vulnerabilidade à Luz do Dia",
				"efeitos": [
					{
						"c": "debilitado",
						"d": "cena"
					}
				]
			}
		}
	},
	"XxD1i2mq6QdiJmzP": {
		"nome": "Engenho de Guerra Goblin",
		"itens": {
			"TLX9unucnb9Yxmf6": {
				"nome": "Poça de óleo 5",
				"efeitos": [
					{
						"c": "vulneravel",
						"d": "cena"
					},
					{
						"c": "caido",
						"d": "cena"
					}
				]
			}
		}
	},
	"Y0XNt9nyRV55b5HF": {
		"nome": "Kobold Veterano",
		"itens": {
			"Jfb6VrLMOOstthJC": {
				"nome": "Sensibilidade a Luz",
				"efeitos": [
					{
						"c": "ofuscado",
						"d": "cena"
					}
				]
			}
		}
	},
	"ydfQY3p0b1er6RbV": {
		"nome": "Trog Caçador",
		"itens": {
			"V6g1sN2UY8vbuv4P": {
				"nome": "Mau Cheiro",
				"efeitos": [
					{
						"c": "enjoado",
						"d": "1d6"
					}
				]
			}
		}
	},
	"YnsJNPOTgy4U4oQt": {
		"nome": "Rhandomm",
		"itens": {
			"D9Bgit68EI4LNjjr": {
				"nome": "Golpe Avassalador",
				"efeitos": [
					{
						"c": "caido",
						"d": "cena"
					}
				],
				"resistencia": "Fortitude evita"
			}
		}
	},
	"YsgRbTedVHrYNp5N": {
		"nome": "Lefeu, Ezzayn (Batalhão Burodron)",
		"itens": {
			"D2R3tNAFtPDKblP7": {
				"nome": "Subjugar",
				"rolagens": [
					{
						"nome": "Derrubar",
						"formula": "1d20 + 54",
						"tipo": "",
						"type": "formula"
					},
					{
						"nome": "Quem perde por 5 ou mais",
						"formula": "8d8",
						"tipo": "corte",
						"type": "dano"
					}
				]
			}
		}
	},
	"zbZdKJc1E0L5ifw8": {
		"nome": "Decúria",
		"itens": {
			"f4Vx79nJVTQemnLi": {
				"nome": "Medo de Altura",
				"efeitos": [
					{
						"c": "abalado",
						"d": "cena"
					}
				]
			}
		}
	},
	"zygdaNCiUnoAxMit": {
		"nome": "Engenho de Guerra Goblin",
		"itens": {
			"TLX9unucnb9Yxmf6": {
				"nome": "Poça de óleo 5",
				"efeitos": [
					{
						"c": "vulneravel",
						"d": "cena"
					},
					{
						"c": "caido",
						"d": "cena"
					}
				]
			}
		}
	}
};
