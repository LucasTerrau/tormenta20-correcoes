import { MODULE_ID } from "../constants.mjs";
import { aoPedido, pedirAoMestre, warn, wrap } from "../util.mjs";

/**
 * Magias e poderes que convocam criaturas (Conjurar Monstro, Conjurar Mortos-Vivos, Enxame de Pestes, Enxame Rubro,
 * Bola de Fogo com a esfera flamejante, Servo Morto-Vivo, Servos do Dragão, Tropas Goblinoides, Cuspir Enxame, Criar
 * Ilusão) não punham nada na mesa, embora o sistema traga as criaturas prontas no compêndio "Convocações".
 * Correção: ao usar a magia ou o poder, o cartão ganha um botão "Pôr na cena" com a criatura certa (o tamanho do monstro e
 * o número de esqueletos ou enxames seguem os aprimoramentos escolhidos; kobolds e goblinoides rolam a quantidade). O
 * mestre cria os tokens ao lado de quem conjurou, com o jogador como dono. Somem no fim da cena (efeito no conjurador);
 * Conjurar Monstro tira o monstro anterior; o Servo Morto-Vivo é um parceiro e fica.
 * Capangas (HdA p. 240–241): os poderes que invocam capangas sem ficha no compêndio (Invocar os Ancestrais, Rei do Crime,
 * o aprimoramento Gênese Elemental, Meiose Glópica; Legião Tapistana, de Tauron, na Guerra Artoniana) ganham uma ficha simples com os números do texto, e os efeitos que
 * valem para capangas entram (Comandante de Campo, Estandarte, Flauta convocadora, Trombeta do Cruzado, Especialista em
 * Invocações).
 */
const PACOTE = "tormenta20.convocacoes";
const escapar = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Conta quantas vezes um aprimoramento foi aplicado (o sistema junta repetições em qty). */
const vezes = (efeitos, re) => efeitos.filter((e) => re.test(slug(e.description))).reduce((s, e) => s + (Number(e.qty) || 1), 0);

const TAMANHOS = [
	["colossal", "Monstro Conjurado (C)"],
	["enorme", "Monstro Conjurado (E)"],
	["grande", "Monstro Conjurado (G)"],
	["medio", "Monstro Conjurado (M)"]
];

/** Nome da magia ou poder → o que convoca. `escolher(efeitos)` devolve {criatura, quantidade|formula} ou null. */
const FONTES = {
	"conjurar monstro": {
		unico: true,
		escolher: (ef) => {
			const t = TAMANHOS.find(([k]) => vezes(ef, new RegExp(`tamanho do monstro para ${k}`)));
			return { criatura: t?.[1] ?? "Monstro Conjurado (P)", quantidade: 1 };
		}
	},
	"conjurar mortos-vivos": {
		capanga: true,
		escolher: (ef) => {
			const criatura = vezes(ef, /conjura sombras/) ? "Sombra Conjurada" : vezes(ef, /conjura carnicais/) ? "Carniçal Conjurado" : "Esqueleto Conjurado";
			return { criatura, quantidade: 6 + vezes(ef, /numero de mortos-vivos/) };
		}
	},
	"enxame de pestes": { escolher: (ef) => ({ criatura: "Enxame de Pestes", quantidade: 1 + vezes(ef, /numero de enxames/) }) },
	"enxame rubro": { escolher: () => ({ criatura: "Enxame Rubro", quantidade: 1 }) },
	"cuspir enxame": { escolher: () => ({ criatura: "Enxame de Insetos Rubro", quantidade: 1 }) },
	"bola de fogo": { escolher: (ef) => (vezes(ef, /esfera flamejante/) ? { criatura: "Esfera Flamejante", quantidade: 1 } : null) },
	"criar ilusao": { escolher: () => ({ criatura: "Ilusão", quantidade: 1 }) },
	"servo morto-vivo": { permanente: true, escolher: () => ({ criatura: "Morto-Vivo", quantidade: 1 }) },
	"servos do dragao": { capanga: true, escolher: () => ({ criatura: "Servo do Dragão", formula: "2d4+1" }) },
	"tropas goblinoides": { capanga: true, escolher: () => ({ criatura: "Tropa Goblinoide", formula: "1d4+1" }) },
	// Sem criatura no compêndio: um marcador para mover na cena (o dano sai do cartão do poder).
	"estouro da trobada": { marcador: { tamanho: "eno", lado: 3 }, escolher: () => ({ criatura: "Manada", quantidade: 1 }) },
	"chamado da colmeia": { marcador: { tamanho: "med", lado: 1 }, escolher: () => ({ criatura: "Enxame de Abelhas", quantidade: 1 }) },
	"guardiao celestial": { unico: true, marcador: { tamanho: "med", lado: 1, pv: 100 }, escolher: () => ({ criatura: "Guardião Celestial", quantidade: 1 }) },
	// Capangas sem ficha no compêndio (HdA): a ficha é montada com os números do texto.
	"invocar os ancestrais": { capanga: true, marcador: { tamanho: "med", lado: 1, pv: 1, defesa: "dono", desloc: 9 }, nota: "incorpóreos; cada ancestral dá +2 no dano de um personagem adjacente", escolher: () => ({ criatura: "Ancestral", formula: "1d4+1" }) },
	"legiao tapistana": { capanga: true, marcador: { tamanho: "med", lado: 1, pv: 1, defesa: 19, desloc: 6 }, nota: "For 3, Des 0; cada legionário dá +2 cumulativo na Defesa de um aliado adjacente e some quando um ataque contra ele erra; falham em testes de resistência e opostos; só agem com ordem", escolher: () => ({ criatura: "Legionário", formula: "1d4+1" }) },
	"rei do crime": { capanga: true, marcador: { tamanho: "med", lado: 1, pv: 1, defesa: 17, desloc: 9, dano: [["1d6+5", "corte"]] }, nota: "Ataque Furtivo +4d6", escolher: () => ({ criatura: "Assassino", formula: "2d4+2" }) }
};

/**
 * Aprimoramentos que convocam junto com outra habilidade: reconhecidos pela descrição do efeito aplicado (o sistema
 * escreve "nome - descrição" quando o efeito vem de outro item). `escolher(efeitos, item)`.
 */
const EXTRAS = [
	{
		re: /capangas elementais/,
		fonte: "Gênese Elemental",
		capanga: true,
		magica: true,
		escolher: (ef, item) => {
			const tipo = tipoDeDano(item);
			return { criatura: `Elemental${tipo ? ` (${tipo})` : ""}`, formula: `1d4+${Number(item.system?.circulo) || 1}`, marcador: { tamanho: "peq", lado: 1, pv: 1, defesa: 15, desloc: 9, dano: [["1d6+1", tipo || ""]] } };
		}
	},
	{
		re: /meiose glopica/,
		fonte: "Meiose Glópica",
		capanga: true,
		nota: "uma vez por rodada, sacrificar um glop em alcance curto reduz um dano à metade",
		escolher: () => ({ criatura: "Glop", formula: "1d4+2", marcador: { tamanho: "med", lado: 1, pv: 1, defesa: 10, desloc: 6, escalada: 6, dano: [["1d4", "impacto"], ["1d4", "acido"]] } })
	}
];

const TIPOS_DE_DANO = new Set(["acido", "corte", "eletricidade", "essencia", "fogo", "frio", "impacto", "luz", "perfuracao", "psiquico", "trevas"]);
function tipoDeDano(item) {
	for (const r of item?.system?.rolls ?? []) {
		if (r.type !== "dano") continue;
		for (const parte of r.parts ?? []) if (TIPOS_DE_DANO.has(slug(parte?.[1]))) return slug(parte[1]);
	}
	return "";
}

const temPoder = (actor, nome) => !!actor?.items?.some((i) => i.type === "poder" && slug(i.name) === nome);
const empunhado = (actor, re) => !!actor?.items?.some((i) => re.test(slug(i.name)) && (i.system?.equipado === true || Number(i.system?.equipado) > 0 || i.system?.equipado2?.slot));

/**
 * O que vale para as criaturas desta convocação, conforme quem conjura (HdA p. 241: capangas convocados recebem os
 * efeitos que valem para capangas):
 * - Comandante de Campo (nobre): um capanga a mais, +2 no dano e Defesa + Carisma.
 * - Estandarte empunhado (ou portátil): capangas com +1 na Defesa e no dano.
 * - Flauta convocadora empunhada: magia que conjura capangas conjura um a mais.
 * - Trombeta do Cruzado empunhada: capangas de poder concedido ou magia divina com +2 no dano (o –1 PM fica com o jogador).
 * - Especialista em Invocações (arcanista): criaturas de habilidade mágica com Defesa + atributo-chave.
 * - Chefe de Gangue (ladino): fica anotado no cartão (Ataque Furtivo +1d6, Evasão e os Reflexos do ladino).
 */
function bonusDoConjurador(actor, item, fonte) {
	const r = { extra: 0, defesa: 0, dano: 0, notas: [] };
	const magica = item?.type === "magia" || !!fonte.magica;
	if (fonte.capanga && temPoder(actor, "comandante de campo")) {
		r.extra += 1;
		r.defesa += Number(actor.system?.atributos?.car?.value) || 0;
		r.dano += 2;
		r.notas.push("Comandante de Campo");
	}
	if (fonte.capanga && empunhado(actor, /^estandarte/)) {
		r.defesa += 1;
		r.dano += 1;
		r.notas.push("Estandarte");
	}
	if (fonte.capanga && item?.type === "magia" && empunhado(actor, /^flauta convocadora/)) {
		r.extra += 1;
		r.notas.push("Flauta convocadora");
	}
	if (fonte.capanga && (item?.system?.tipo === "concedido" || (item?.type === "magia" && item.system?.tipo === "div")) && empunhado(actor, /^trombeta do cruzado/)) {
		r.dano += 2;
		r.notas.push("Trombeta do Cruzado");
	}
	if (magica && temPoder(actor, "especialista em invocacoes")) {
		const atributo = actor.system?.attributes?.conjuracao || "int";
		r.defesa += Number(actor.system?.atributos?.[atributo]?.value) || 0;
		r.notas.push("Especialista em Invocações");
	}
	if (fonte.capanga && temPoder(actor, "chefe de gangue")) r.notas.push("Chefe de Gangue: Ataque Furtivo +1d6, Evasão e os Reflexos do ladino");
	return r;
}

async function limparBonus(ator) {
	const antigos = ator.effects.filter((e) => e.getFlag(MODULE_ID, "bonusDoConjurador")).map((e) => e.id);
	if (antigos.length) await ator.deleteEmbeddedDocuments("ActiveEffect", antigos);
}

async function criarBonus(ator, dono, bonus) {
	const changes = [];
	if (bonus?.defesa) changes.push({ key: "system.attributes.defesa.bonus", type: "add", value: String(bonus.defesa) });
	if (bonus?.dano) changes.push({ key: "system.modificadores.dano.geral", type: "add", value: String(bonus.dano) });
	if (!changes.length) return;
	await ator.createEmbeddedDocuments("ActiveEffect", [
		{ name: `Bônus de ${dono.name} (${bonus.notas.filter((n) => !/^Chefe/.test(n)).join(", ")})`, img: "icons/svg/upgrade.svg", type: "base", system: { changes }, flags: { [MODULE_ID]: { bonusDoConjurador: true } } }
	]);
}

const fonteDe = (item) => (["magia", "poder"].includes(item?.type) ? FONTES[slug(item.name)] : null);

/** Cartão com o botão de pôr na cena (depois do cartão da magia). */
async function oferecer(actor, item, efeitos, fonte = fonteDe(item)) {
	const escolha = fonte?.escolher(efeitos ?? [], item);
	if (!escolha) return;
	const nomeFonte = fonte.fonte ?? item.name;
	let quantidade = escolha.quantidade;
	if (escolha.formula) {
		const roll = await new Roll(escolha.formula).evaluate();
		quantidade = roll.total;
		await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${nomeFonte}: quantos aparecem` });
	}
	const bonus = bonusDoConjurador(actor, item, fonte);
	quantidade += bonus.extra;
	const marcador = foundry.utils.deepClone(escolha.marcador ?? fonte.marcador ?? null);
	if (marcador?.defesa === "dono") marcador.defesa = Number(actor.system?.attributes?.defesa?.value) || 10;
	const dados = { actorId: actor.id, tokenId: actor.token?.id ?? actor.getActiveTokens()[0]?.id ?? null, sceneId: canvas?.scene?.id ?? null, fonte: nomeFonte, criatura: escolha.criatura, quantidade, unico: !!fonte.unico, permanente: !!fonte.permanente, img: item.img, marcador, capanga: !!fonte.capanga, bonus };
	const extras = [bonus.extra ? `${bonus.extra} a mais` : "", bonus.defesa ? `Defesa +${bonus.defesa}` : "", bonus.dano ? `dano +${bonus.dano}` : ""].filter(Boolean).join(", ");
	const texto = `${quantidade > 1 ? `${quantidade} × ` : ""}${escolha.criatura}${extras ? ` (${extras}: ${bonus.notas.filter((n) => !/^Chefe/.test(n)).join(", ")})` : ""}`;
	const notas = [fonte.nota, ...bonus.notas.filter((n) => /^Chefe/.test(n))].filter(Boolean);
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor }),
		content: `<div class="t20c-invocacao"><p><strong>${escapar(nomeFonte)}</strong>: ${escapar(texto)}${fonte.permanente ? " (parceiro)" : " (somem no fim da cena)"}.</p>${notas.length ? `<p class="t20c-mudo">${escapar(notas.join("; "))}.</p>` : ""}<button type="button" data-t20c-invocar><i class="fa-solid fa-dragon"></i> Pôr na cena</button></div>`,
		flags: { [MODULE_ID]: { invocacao: dados } }
	});
}

/** Ator do mundo com a criatura (um por conjurador e criatura), dono = donos de quem conjurou. */
async function atorDaCriatura(dono, criatura, permanente, marcador = null, img = null) {
	const pasta = game.folders.find((f) => f.type === "Actor" && f.getFlag(MODULE_ID, "invocacoes")) ?? (await Folder.create({ name: "Invocações", type: "Actor", color: "#5b3a8c", flags: { [MODULE_ID]: { invocacoes: true } } }));
	const nome = `${criatura} (${dono.name})`;
	const existente = game.actors.find((a) => a.getFlag(MODULE_ID, "criatura")?.dono === dono.id && a.getFlag(MODULE_ID, "criatura")?.nome === criatura);
	if (existente && !permanente) return existente;
	const pack = game.packs.get(PACOTE);
	const entrada = marcador ? null : (await pack?.getIndex())?.find((e) => e.name === criatura);
	if (!entrada && !marcador) {
		ui.notifications.warn(`Convocação: "${criatura}" não está no compêndio de convocações do sistema.`);
		return null;
	}
	const dados = entrada
		? game.actors.fromCompendium(await pack.getDocument(entrada._id))
		: { type: "simple", img: img ?? "icons/svg/mystery-man.svg", system: { tracos: { tamanho: marcador.tamanho }, ...(marcador.pv ? { attributes: { pv: { value: marcador.pv, max: marcador.pv } } } : {}) }, prototypeToken: { width: marcador.lado, height: marcador.lado, texture: { src: img ?? "icons/svg/mystery-man.svg" } } };
	dados.name = nome;
	dados.folder = pasta.id;
	const donos = Object.fromEntries(Object.entries(dono.ownership ?? {}).filter(([k, v]) => k !== "default" && v >= CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER));
	dados.ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE, ...donos };
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.criatura`, { dono: dono.id, nome: criatura });
	dados.prototypeToken = { ...(dados.prototypeToken ?? {}), name: criatura, actorLink: !!permanente, disposition: dono.prototypeToken?.disposition ?? CONST.TOKEN_DISPOSITIONS.FRIENDLY };
	return Actor.create(dados);
}

/**
 * Ficha montada pelo texto (capangas sem ficha no compêndio): Defesa, deslocamento e o dano automático. A base da
 * Defesa é ajustada até o valor pedido (a ficha simples soma atributo e bônus por conta própria).
 */
async function aplicarFicha(ator, marcador) {
	if (!marcador) return;
	const mudar = {};
	if (marcador.desloc) mudar["system.attributes.movement.walk.base"] = marcador.desloc;
	if (marcador.escalada) mudar["system.attributes.movement.climb.base"] = marcador.escalada;
	if (Object.keys(mudar).length) await ator.update(mudar);
	const alvo = Number(marcador.defesa);
	const atual = Number(ator.system?.attributes?.defesa?.value);
	if (alvo && Number.isFinite(atual) && atual !== alvo) await ator.update({ "system.attributes.defesa.base": (Number(ator.system.attributes.defesa.base) || 10) + alvo - atual });
	if (!marcador.dano?.length || ator.items.some((i) => i.getFlag(MODULE_ID, "danoAutomatico"))) return;
	const pack = game.packs.get(PACOTE);
	const modelo = (await pack?.getIndex())?.find((e) => e.name === "Esqueleto Conjurado");
	const base = modelo ? (await pack.getDocument(modelo._id))?.items?.find((i) => i.type === "poder")?.toObject() : null;
	const item = base ?? { name: "Ataque", type: "poder", img: "icons/svg/sword.svg", system: { rolls: [] } };
	delete item._id;
	item.name = "Dano automático";
	foundry.utils.setProperty(item, "system.rolls", [{ name: "Dano", key: "dano0", type: "dano", parts: marcador.dano.map(([f, t]) => [f, t, ""]), versatil: "", adaptavel: "" }]);
	foundry.utils.setProperty(item, `flags.${MODULE_ID}.danoAutomatico`, true);
	await ator.createEmbeddedDocuments("Item", [item]);
}

/** Casas livres em volta do token de quem conjurou (espiral), no grid da cena. */
function posicoes(cena, origem, n, lado) {
	const g = cena.grid.size;
	const ocupado = (x, y) => cena.tokens.some((t) => x < t.x + t.width * g && x + lado * g > t.x && y < t.y + t.height * g && y + lado * g > t.y);
	const cx = origem ? origem.x : Math.round(cena.dimensions.sceneX + cena.dimensions.sceneWidth / 2 - g / 2);
	const cy = origem ? origem.y : Math.round(cena.dimensions.sceneY + cena.dimensions.sceneHeight / 2 - g / 2);
	const lista = [];
	const passo = lado * g;
	for (let r = 1; lista.length < n && r < 20; r++) {
		for (let dx = -r; dx <= r && lista.length < n; dx++) {
			for (let dy = -r; dy <= r && lista.length < n; dy++) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
				const x = cx + dx * passo;
				const y = cy + dy * passo;
				if (x < 0 || y < 0 || x > cena.dimensions.width - passo || y > cena.dimensions.height - passo) continue;
				if (ocupado(x, y) || lista.some((p) => p.x === x && p.y === y)) continue;
				lista.push({ x, y });
			}
		}
	}
	return lista;
}

/** Só no mestre: cria os tokens e o efeito que os tira no fim da cena. */
export async function invocar(dados) {
	const dono = game.actors.get(dados.actorId);
	const cena = game.scenes.get(dados.sceneId) ?? canvas?.scene;
	if (!dono || !cena) return ui.notifications.warn("Convocação: abra a cena onde a criatura deve aparecer.");
	// Conjurar Monstro: só um por vez. O efeito anterior sai e leva o monstro junto.
	if (dados.unico) {
		const antigos = dono.effects.filter((e) => e.getFlag(MODULE_ID, "invocacao")?.fonte === dados.fonte).map((e) => e.id);
		if (antigos.length) await dono.deleteEmbeddedDocuments("ActiveEffect", antigos);
	}
	const ator = await atorDaCriatura(dono, dados.criatura, dados.permanente, dados.marcador, dados.img);
	if (!ator) return;
	await limparBonus(ator);
	await aplicarFicha(ator, dados.marcador);
	if (dados.bonus) await criarBonus(ator, dono, dados.bonus);
	const origem = cena.tokens.get(dados.tokenId) ?? cena.tokens.find((t) => t.actorId === dono.id);
	const lado = Math.max(1, Number(ator.prototypeToken?.width) || 1);
	const lugares = posicoes(cena, origem, dados.quantidade, lado);
	const tokens = [];
	for (const p of lugares) {
		const t = await ator.getTokenDocument({ x: p.x, y: p.y, [`flags.${MODULE_ID}.invocada`]: { dono: dono.id, fonte: dados.fonte } });
		tokens.push(t.toObject());
	}
	const criados = await cena.createEmbeddedDocuments("Token", tokens);
	if (!dados.permanente && criados.length) {
		await dono.createEmbeddedDocuments("ActiveEffect", [
			{
				name: `${dados.fonte}: ${criados.length > 1 ? `${criados.length} × ` : ""}${dados.criatura}`,
				img: dados.img ?? ator.img,
				type: "base",
				transfer: false,
				duration: { value: null, units: "seconds", expiry: "sceneEnd" },
				system: { changes: [] },
				flags: { [MODULE_ID]: { invocacao: { fonte: dados.fonte, cena: cena.id, tokens: criados.map((t) => t.id) } } }
			}
		]);
	}
	return criados;
}

/**
 * Espírito Animal (Deuses de Arton): até o fim da cena, arma natural (1d6, x2, corte/impacto/perfuração), 10 PV
 * temporários (+5 por PM adicional) e não pode ser flanqueado. Antes o poder só mostrava o cartão.
 */
const ehEspiritoAnimal = (item) => item?.type === "poder" && slug(item.name) === "espirito animal";

async function escolherTipoDeDano() {
	const opcoes = [["corte", "Corte"], ["impacto", "Impacto"], ["perfuracao", "Perfuração"]].map(([v, r], i) => `<label class="t20c-check"><input type="radio" name="tipo" value="${v}" ${i === 0 ? "checked" : ""}> ${r}</label>`).join("");
	return foundry.applications.api.DialogV2.wait({
		window: { title: "Espírito Animal: tipo de dano", icon: "fa-solid fa-paw" },
		content: `<p>Tipo de dano da arma natural do espírito:</p><div class="t20c-apagar-lista">${opcoes}</div>`,
		buttons: [{ action: "ok", label: "Conjurar", icon: "fa-solid fa-check", default: true, callback: (event, botao) => botao.form.querySelector("input[name=tipo]:checked")?.value ?? "corte" }],
		rejectClose: false
	});
}

async function espiritoAnimal(actor, poder, efeitos) {
	const tipo = await escolherTipoDeDano();
	if (!tipo) return;
	const temp = 10 + 5 * vezes(efeitos ?? [], /pv temporarios/);
	const antigos = actor.effects.filter((e) => e.getFlag(MODULE_ID, "espiritoAnimal")).map((e) => e.id);
	if (antigos.length) await actor.deleteEmbeddedDocuments("ActiveEffect", antigos);
	const pack = game.packs.get("tormenta20.equipamentos");
	const entrada = (await pack?.getIndex())?.find((e) => e.name === "Clava");
	if (!entrada) return ui.notifications.warn("Espírito Animal: o compêndio de equipamentos do sistema não está disponível.");
	const dados = game.items.fromCompendium(await pack.getDocument(entrada._id));
	dados.name = "Espírito Animal (arma natural)";
	dados.img = poder.img;
	foundry.utils.mergeObject(dados.system, { preco: 0, peso: 0, espacos: 0, criticoM: 20, criticoX: 2, proficiencia: "simples", source: "" });
	const dano = dados.system.rolls?.find((r) => r.type === "dano");
	if (dano?.parts?.[0]) dano.parts[0] = ["1d6", tipo, ""];
	foundry.utils.setProperty(dados, `flags.${MODULE_ID}.conjurada`, true);
	const [arma] = await actor.createEmbeddedDocuments("Item", [dados]);
	if (arma && !game.settings.get("tormenta20", "equipmentSlots")) await arma.update({ "system.equipado": 1 });
	const atual = Number(actor.system?.attributes?.pv?.temp) || 0;
	if (temp > atual) await actor.update({ "system.attributes.pv.temp": temp });
	await actor.createEmbeddedDocuments("ActiveEffect", [
		{
			name: "Espírito Animal",
			img: poder.img,
			type: "base",
			transfer: false,
			duration: { value: null, units: "seconds", expiry: "sceneEnd" },
			system: { changes: [] },
			description: "<p>Não pode ser flanqueado. Uma vez por rodada, ao agredir com outra arma, pode gastar 1 PM para um ataque corpo a corpo extra com a arma do espírito.</p>",
			flags: { [MODULE_ID]: { espiritoAnimal: { arma: arma?.id ?? null, temp } } }
		}
	]);
	await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${escapar(actor.name)}</strong> conjura o espírito animal: arma natural 1d6 (${escapar(tipo === "perfuracao" ? "perfuração" : tipo)}), ${temp} PV temporários e não pode ser flanqueado até o fim da cena.</p>` });
}

async function tirarTokens(cenaId, ids = []) {
	const cena = game.scenes.get(cenaId);
	const existem = ids.filter((id) => cena?.tokens.has(id));
	if (existem.length) await cena.deleteEmbeddedDocuments("Token", existem).catch((error) => warn("Falha ao tirar as criaturas convocadas.", error));
}

export default {
	id: "invocacoes",
	name: "Convocações vão para a cena",
	hint: "Conjurar Monstro, Conjurar Mortos-Vivos, Enxame de Pestes, Enxame Rubro, Bola de Fogo (esfera flamejante), Servo Morto-Vivo, Servos do Dragão, Tropas Goblinoides, Cuspir Enxame e Criar Ilusão ganham no cartão um botão para pôr as criaturas do compêndio Convocações na cena, ao lado de quem conjurou (tamanho e número pelos aprimoramentos). Capangas do Heróis de Arton (Invocar os Ancestrais, Rei do Crime, Gênese Elemental, Meiose Glópica) e a Legião Tapistana (Guerra Artoniana) ganham ficha simples, com Comandante de Campo, Estandarte, Flauta convocadora, Trombeta do Cruzado e Especialista em Invocações. Somem no fim da cena.",
	init() {
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			const usando = this.actor && Array.isArray(config.options?.effects);
			const resultado = await wrapped(config, ...args);
			if (usando && fonteDe(this)) await oferecer(this.actor, this, config.options?.onUseEffects).catch((error) => warn("Falha ao oferecer a convocação.", error));
			if (usando) {
				for (const extra of EXTRAS) {
					if ((config.options?.onUseEffects ?? []).some((e) => extra.re.test(slug(e.description)))) await oferecer(this.actor, this, config.options.onUseEffects, extra).catch((error) => warn("Falha ao oferecer a convocação.", error));
				}
			}
			if (usando && ehEspiritoAnimal(this)) await espiritoAnimal(this.actor, this, config.options?.onUseEffects).catch((error) => warn("Falha no Espírito Animal.", error));
			return resultado;
		});
		// Fim da cena: a arma do espírito some e os PV temporários que ele deu saem.
		Hooks.on("deleteActiveEffect", (efeito, options, userId) => {
			const marca = efeito.getFlag?.(MODULE_ID, "espiritoAnimal");
			const actor = efeito.parent;
			if (!marca || userId !== game.userId || actor?.documentName !== "Actor") return;
			if (marca.arma && actor.items.has(marca.arma)) actor.deleteEmbeddedDocuments("Item", [marca.arma]).catch(() => {});
			const temp = Number(actor.system?.attributes?.pv?.temp) || 0;
			if (temp > 0) actor.update({ "system.attributes.pv.temp": Math.max(0, temp - (Number(marca.temp) || 0)) }).catch(() => {});
		});
		aoPedido("t20cInvocar", (dados) => invocar(dados));
		aoPedido("t20cTirarInvocadas", ({ cena, tokens }) => tirarTokens(cena, tokens));
		Hooks.on("renderChatMessageHTML", (message, html) => {
			const dados = message.getFlag(MODULE_ID, "invocacao");
			const botao = html.querySelector?.("[data-t20c-invocar]");
			if (!dados || !botao) return;
			const dono = game.actors.get(dados.actorId);
			if (!game.user.isGM && !dono?.isOwner) return void botao.remove();
			botao.addEventListener("click", async (event) => {
				event.preventDefault();
				botao.disabled = true;
				const pedido = { ...dados, sceneId: canvas?.scene?.id ?? dados.sceneId };
				try {
					if (game.user.isGM) await invocar(pedido);
					else if (!pedirAoMestre("t20cInvocar", pedido)) ui.notifications.warn("Convocação: precisa de um mestre conectado para pôr as criaturas na cena.");
				} finally {
					setTimeout(() => (botao.disabled = false), 1500);
				}
			});
		});
		// Fim da cena (ou efeito apagado): os tokens convocados somem.
		Hooks.on("deleteActiveEffect", (efeito, options, userId) => {
			const marca = efeito.getFlag?.(MODULE_ID, "invocacao");
			if (!marca || userId !== game.userId) return;
			// Jogador sem permissão de apagar tokens: o mestre tira.
			if (game.user.isGM) tirarTokens(marca.cena, marca.tokens);
			else pedirAoMestre("t20cTirarInvocadas", { cena: marca.cena, tokens: marca.tokens });
		});
		// Todas as criaturas destruídas: o efeito no conjurador sai também (Conjurar Monstro pode ser lançada de novo).
		Hooks.on("deleteToken", (token, options, userId) => {
			const marca = token.getFlag?.(MODULE_ID, "invocada");
			if (!marca || !game.user.isActiveGM) return;
			const dono = game.actors.get(marca.dono);
			const ef = dono?.effects.find((e) => e.getFlag(MODULE_ID, "invocacao")?.tokens?.includes(token.id));
			if (!ef) return;
			const resto = ef.getFlag(MODULE_ID, "invocacao").tokens.filter((id) => id !== token.id && token.parent?.tokens.has(id));
			if (!resto.length) ef.delete().catch(() => {});
		});
	}
};
