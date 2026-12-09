import { MODULE_ID } from "../constants.mjs";
import { dadosDoItem } from "./fontes.mjs";
import { nomeEscola } from "./pecas.mjs";
import { ATRIBUTOS, NOME_ATRIBUTO, SIGLA, escapar, normalizar } from "./regras.mjs";

/**
 * Golem desperto (Ameaças de Arton p. 134-135). A raça do suplemento só dá Chassi, Criatura Artificial e Propósito de
 * Criação; o livro pede mais três escolhas: o material do chassi, a fonte de energia e o tamanho. Cada escolha vira na
 * ficha o poder de raça do compêndio. O Médio não tem item e nasce aqui; o Dourado vem de Deuses de Arton (p. 279).
 * Os modificadores de atributo da tabela são os do livro e servem para a prévia do assistente: na ficha, quem soma é o
 * efeito de cada item. O Mashin também é um chassi, mas o compêndio o traz como raça à parte.
 */
const ADA = "Compendium.suplementos-de-arton.ameacas-de-arton.Item.";
const DDA = "Compendium.suplementos-de-arton.deuses-de-arton.Item.";
/** O Chassi do Ameaças de Arton entre os poderes da raça: é o que separa o golem desperto do golem do Jogo do Ano. */
const CHASSI_DO_SUPLEMENTO = `${ADA}Gnpk9MDAtonyUBL0`;

export const CHASSIS = [
	{ id: "barro", nome: "Barro", uuid: `${ADA}u1T4SajbM6BEGXMD`, atributos: { con: 2 } },
	{ id: "bronze", nome: "Bronze", uuid: `${ADA}lPhrrs40gViNiQOT`, atributos: {}, escolhe: 2 },
	{ id: "carne", nome: "Carne", uuid: `${ADA}O9O5PZTW7KcyWYnH`, atributos: { con: 2, for: 1, car: -1 }, proibe: ["elemental:agua", "elemental:fogo", "vapor"] },
	{ id: "dourado", nome: "Dourado", uuid: `${DDA}IV9njukdROwW5bOr`, atributos: { car: 2, for: 1 }, livro: "Deuses de Arton" },
	{ id: "espelhos", nome: "Espelhos", uuid: `${ADA}2ghxMKjCiUDiTNjq`, atributos: { car: 2, sab: 1, con: -1 } },
	{ id: "ferro", nome: "Ferro", uuid: `${ADA}I2kQw0yWATUDkveo`, atributos: { for: 1, con: 1 } },
	{ id: "gelo", nome: "Gelo Eterno", uuid: `${ADA}aCudlZenYYvAKRlQ`, atributos: { con: 2 }, proibe: ["elemental:fogo", "vapor"] },
	{ id: "pedra", nome: "Pedra", uuid: `${ADA}u4D1KBXjWEybe7j6`, atributos: { con: 2 } },
	{ id: "sucata", nome: "Sucata", uuid: `${ADA}xEehXpDZeiMOZvVz`, atributos: { for: 1, con: 1 } }
];

/** Espíritos da fonte Elemental: o nome bate com o fim do nome do efeito de opção ("Elemental: água (frio)"). */
export const ELEMENTOS = [
	{ id: "agua", nome: "água (frio)" },
	{ id: "ar", nome: "ar (eletricidade)" },
	{ id: "fogo", nome: "fogo (fogo)" },
	{ id: "terra", nome: "terra (ácido)" }
];

export const FONTES = [
	{ id: "alquimica", nome: "Alquímica", uuid: `${ADA}b04Y1RXWdRA7c1vn` },
	{ id: "elemental", nome: "Elemental", uuid: `${ADA}f8qvwzGNbFmFamT6` },
	{ id: "sagrada", nome: "Sagrada", uuid: `${ADA}TWKHNh9uvQyIucOf` },
	{ id: "vapor", nome: "Vapor", uuid: `${ADA}NMYpoqfTH54B4YzN` }
];

export const TAMANHOS = [
	{ id: "peq", nome: "Pequeno", uuid: `${ADA}2BrXRlfqgQG8W2PK`, atributos: { des: 1 } },
	{ id: "med", nome: "Médio", uuid: null, atributos: {} },
	{ id: "gra", nome: "Grande", uuid: `${ADA}5aL03V6Zi2vFoo0A`, atributos: { des: -1 } }
];

/** Fonte Sagrada: "uma magia divina de 1º círculo a sua escolha (atributo-chave Sabedoria)". */
const SAGRADA = { tipo: "div", atributo: "sab" };

const sinal = (v) => (v > 0 ? `+${v}` : `${v}`);
const resumoDeAtributos = (mods) =>
	ATRIBUTOS.filter((k) => mods[k])
		.map((k) => `${SIGLA[k]} ${sinal(mods[k])}`)
		.join(", ");

export function ehGolemDesperto(raca) {
	return (raca?.system?.grants ?? []).some((g) => (g.choices ?? []).some((c) => c.uuid === CHASSI_DO_SUPLEMENTO));
}

/** Escolhas feitas no estado do assistente (golem.chassi, golem.bronze, golem.fonte, golem.elemento, golem.magia, golem.tamanho). */
export function escolhaDoGolem(app) {
	if (!ehGolemDesperto(app.raca)) return null;
	const g = app.estado.golem ?? {};
	const chassi = CHASSIS.find((c) => c.id === g.chassi) ?? null;
	const fonte = FONTES.find((f) => f.id === g.fonte) ?? null;
	return {
		chassi,
		bronze: chassi?.escolhe ? [g.bronze ?? []].flat().filter((k) => ATRIBUTOS.includes(k)) : [],
		fonte,
		elemento: fonte?.id === "elemental" ? (ELEMENTOS.find((e) => e.id === g.elemento) ?? null) : null,
		magia: fonte?.id === "sagrada" ? magiasDaSagrada(app).find((m) => m.uuid === g.magia) ?? null : null,
		tamanho: TAMANHOS.find((t) => t.id === g.tamanho) ?? null
	};
}

/** Modificadores de atributo do chassi (com os +1 do Bronze) e do tamanho. */
export function atributosDoGolem(app) {
	const r = Object.fromEntries(ATRIBUTOS.map((k) => [k, 0]));
	const e = escolhaDoGolem(app);
	if (!e) return r;
	for (const fonte of [e.chassi?.atributos, e.tamanho?.atributos]) for (const [k, v] of Object.entries(fonte ?? {})) r[k] += v;
	for (const k of e.bronze) r[k] += 1;
	return r;
}

/** A fonte (ou o espírito elemental) que o chassi não aceita: Carne e Gelo Eterno. */
const proibida = (chassi, fonte, elemento = null) => Boolean(chassi?.proibe?.includes(fonte) || (elemento && chassi?.proibe?.includes(`${fonte}:${elemento}`)));

/** Magias divinas (e universais) de 1º círculo, sem repetir nome; com o mesmo nome em dois pacotes, fica a do sistema. */
export function magiasDaSagrada(app) {
	const porNome = new Map();
	for (const m of app.c?.magias ?? []) {
		if (![SAGRADA.tipo, "uni"].includes(m.system?.tipo) || (Number(m.system?.circulo) || 1) !== 1) continue;
		const chave = normalizar(m.name);
		const atual = porNome.get(chave);
		if (!atual || (m.pacote?.startsWith("tormenta20.") && !atual.pacote?.startsWith("tormenta20."))) porNome.set(chave, m);
	}
	return [...porNome.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function erroDoGolem(app) {
	const e = escolhaDoGolem(app);
	if (!e) return null;
	if (!e.chassi) return "Escolha o material do chassi do golem.";
	if (e.chassi.escolhe && new Set(e.bronze).size < e.chassi.escolhe) return `${e.chassi.nome}: escolha ${e.chassi.escolhe} atributos diferentes para o +1.`;
	if (!e.fonte) return "Escolha a fonte de energia do golem.";
	if (proibida(e.chassi, e.fonte.id)) return `O chassi de ${e.chassi.nome} não aceita a fonte ${e.fonte.nome}.`;
	if (e.fonte.id === "elemental") {
		if (!e.elemento) return "Escolha o espírito elemental da fonte de energia.";
		if (proibida(e.chassi, "elemental", e.elemento.id)) return `O chassi de ${e.chassi.nome} não aceita espírito elemental de ${e.elemento.nome}.`;
	}
	if (e.fonte.id === "sagrada" && !e.magia) return "Escolha a magia divina da fonte Sagrada.";
	if (!e.tamanho) return "Escolha o tamanho do golem.";
	return null;
}

/** Rótulo com a dica do item do compêndio (passar o mouse mostra o texto do poder). */
const rotulo = (nome, uuid) => (uuid ? `<span class="t20c-termo" data-dica-uuid="${escapar(uuid)}">${escapar(nome)}</span>` : escapar(nome));

function radio(campo, valor, atual, conteudo, { desligado = false, dica = "" } = {}) {
	const nome = `t20c-${campo.replace(/\W/g, "-")}`;
	return `<label class="t20c-opcao ${desligado ? "t20c-mudo" : ""}" ${dica ? `data-tooltip="${escapar(dica)}"` : ""}><input type="radio" name="${nome}" data-campo="${campo}" value="${escapar(valor)}" ${valor === atual ? "checked" : ""} ${desligado && valor !== atual ? "disabled" : ""}> ${conteudo}</label>`;
}

/** Bloco das três escolhas no passo da raça. */
export function renderGolem(app) {
	const e = escolhaDoGolem(app);
	if (!e) return "";
	const g = app.estado.golem ?? {};
	const extra = (mods, texto = "") => {
		const r = [resumoDeAtributos(mods ?? {}), texto].filter(Boolean).join("; ");
		return r ? ` <small class="t20c-mudo">${escapar(r)}</small>` : "";
	};
	const chassis = CHASSIS.map((c) => radio("golem.chassi", c.id, g.chassi, `${rotulo(c.nome, c.uuid)}${extra(c.atributos, [c.escolhe ? `+1 em ${c.escolhe} atributos` : "", c.livro ?? ""].filter(Boolean).join(", "))}`)).join("");
	let bronze = "";
	if (e.chassi?.escolhe) {
		bronze = `<p><strong>${escapar(e.chassi.nome)}:</strong> +1 em ${e.chassi.escolhe} atributos (${e.bronze.length}/${e.chassi.escolhe}) ${ATRIBUTOS.map(
			(k) => `<label class="t20c-check t20c-em-linha"><input type="checkbox" data-campo="golem.bronze" data-lista data-max="${e.chassi.escolhe}" value="${k}" ${e.bronze.includes(k) ? "checked" : ""}> ${escapar(NOME_ATRIBUTO[k])}</label>`
		).join(" ")}</p>`;
	}
	const fontes = FONTES.map((f) => {
		const nao = proibida(e.chassi, f.id);
		return radio("golem.fonte", f.id, g.fonte, rotulo(f.nome, f.uuid), { desligado: nao, dica: nao ? `O chassi de ${e.chassi.nome} não aceita esta fonte.` : "" });
	}).join("");
	let detalheFonte = "";
	if (e.fonte?.id === "elemental") {
		detalheFonte = `<p><strong>Espírito elemental:</strong> ${ELEMENTOS.map((x) => {
			const nao = proibida(e.chassi, "elemental", x.id);
			return radio("golem.elemento", x.id, g.elemento, escapar(x.nome), { desligado: nao, dica: nao ? `O chassi de ${e.chassi.nome} não aceita este espírito.` : "" });
		}).join("")} <small class="t20c-mudo">imune ao tipo de dano do espírito</small></p>`;
	} else if (e.fonte?.id === "sagrada") {
		const opcoes = magiasDaSagrada(app)
			.map((m) => `<option value="${escapar(m.uuid)}" ${m.uuid === g.magia ? "selected" : ""}>${escapar(m.name)} (${escapar(nomeEscola(m.system?.escola))})</option>`)
			.join("");
		detalheFonte = `<p><strong>Magia divina de 1º círculo</strong> <small class="t20c-mudo">(atributo-chave Sabedoria)</small>: <select class="t20c-em-linha" data-campo="golem.magia"><option value="">—</option>${opcoes}</select>${e.magia ? ` ${rotulo(e.magia.name, e.magia.uuid)}` : ""}</p>`;
	}
	const tamanhos = TAMANHOS.map((t) => radio("golem.tamanho", t.id, g.tamanho, `${rotulo(t.nome, t.uuid)}${extra(t.atributos, t.id === "med" ? "sem ajuste" : "")}`)).join("");
	const total = atributosDoGolem(app);
	const resumo = resumoDeAtributos(total);
	return `<fieldset class="t20c-golem"><legend>Golem desperto <small class="t20c-mudo">Ameaças de Arton p. 134</small></legend>
		<p><strong>Chassi:</strong> ${chassis}</p>${bronze}
		<p><strong>Fonte de energia:</strong> ${fontes}</p>${detalheFonte}
		<p><strong>Tamanho:</strong> ${tamanhos}</p>
		${resumo ? `<p class="t20c-mudo">Chassi e tamanho somam: ${escapar(resumo)} (além dos modificadores da raça).</p>` : ""}
	</fieldset>`;
}

/** Nomes dos poderes que o golem recebe pelas escolhas (pré-requisitos dos poderes escolhidos depois). */
export function nomesDoGolem(app) {
	const e = escolhaDoGolem(app);
	if (!e) return [];
	return [e.chassi, e.fonte, e.tamanho].filter((x) => x?.uuid).map((x) => app.nomeDe(x.uuid)).filter(Boolean);
}

/** Texto curto para o resumo final: "chassi de Ferro, fonte Elemental (fogo), Pequeno". */
export function resumoDoGolem(app) {
	const e = escolhaDoGolem(app);
	if (!e?.chassi) return "";
	const fonte = e.fonte ? `fonte ${e.fonte.nome}${e.elemento ? ` (${e.elemento.nome})` : e.magia ? ` (${e.magia.name})` : ""}` : "";
	const bronze = e.bronze.length ? ` (+1 em ${e.bronze.map((k) => SIGLA[k]).join(" e ")})` : "";
	return [`chassi de ${e.chassi.nome}${bronze}`, fonte, e.tamanho?.nome].filter(Boolean).join(", ");
}

/** O Médio não tem item no compêndio: um poder de raça sem efeito, só para a escolha ficar registrada na ficha. */
function itemMedio(img) {
	return {
		name: "Médio",
		type: "poder",
		img: img ?? "icons/environment/creatures/golem-stone-purple.webp",
		system: {
			tipo: "racial",
			subtipo: "Golem",
			source: "T20 - Ameaças de Arton (pág. 135)",
			ativacao: { execucao: "passive", custo: 0 },
			description: { value: "<p>O golem tem tamanho Médio e não recebe ajuste de atributo pelo tamanho.</p>" }
		}
	};
}

/**
 * Dados para criar na ficha: os três poderes (marcados com a escolha) e a magia da fonte Sagrada. As marcas são as que as
 * janelas de escolha das correções gravam, para elas não perguntarem de novo: escolhaDeAtributo (Bronze), escolha
 * (efeito ligado da fonte Elemental) e escolhaDeMagia (Sagrada).
 */
export async function itensDoGolem(app) {
	const e = escolhaDoGolem(app);
	if (!e || erroDoGolem(app)) return [];
	const itens = [];
	const marcar = (dados, parte) => foundry.utils.setProperty(dados, `flags.${MODULE_ID}.golemDesperto`, parte);

	const chassi = await dadosDoItem(e.chassi.uuid);
	if (!chassi) throw new Error(`o material ${e.chassi.nome} não está nos compêndios (falta o módulo Suplementos de Arton?).`);
	marcar(chassi, "chassi");
	if (e.chassi.escolhe) {
		const changes = e.bronze.map((k) => ({ key: `system.atributos.${k}.bonus`, type: "add", value: "1", phase: "initial", priority: null }));
		chassi.effects = [
			...(chassi.effects ?? []),
			{ name: `${chassi.name} (${e.bronze.map((k) => `${NOME_ATRIBUTO[k]} +1`).join(", ")})`, img: chassi.img, type: "base", transfer: true, system: { changes }, flags: { [MODULE_ID]: { escolhaDeAtributo: true } } }
		];
		foundry.utils.setProperty(chassi, `flags.${MODULE_ID}.escolhaDeAtributo`, { atributos: [...e.bronze] });
	}
	itens.push(chassi);

	const fonte = await dadosDoItem(e.fonte.uuid);
	if (!fonte) throw new Error(`a fonte de energia ${e.fonte.nome} não está nos compêndios.`);
	marcar(fonte, "fonte");
	if (e.elemento) {
		// Opções desligadas que a correção dos suplementos põe no item; liga a do espírito escolhido.
		const opcoes = (fonte.effects ?? []).filter((ef) => ef.flags?.[MODULE_ID]?.escolha);
		// O nome da opção é "Elemental: fogo" ou "Elemental: água (frio)": vale a primeira palavra depois dos dois-pontos.
		const elementoDe = (texto) => normalizar(texto).trim().split(/\s+/)[0];
		const alvo = opcoes.find((ef) => elementoDe(ef.name.split(":").at(-1)) === elementoDe(e.elemento.nome));
		for (const ef of opcoes) ef.disabled = ef !== alvo;
		if (alvo) foundry.utils.setProperty(fonte, `flags.${MODULE_ID}.escolha`, alvo._id);
	}
	itens.push(fonte);

	if (e.magia) {
		const magia = await dadosDoItem(e.magia.uuid);
		if (magia) {
			magia.system.tipo = SAGRADA.tipo;
			foundry.utils.setProperty(magia, `flags.${MODULE_ID}.concedida`, { poder: fonte.name, atributo: SAGRADA.atributo, tipo: SAGRADA.tipo });
			foundry.utils.setProperty(fonte, `flags.${MODULE_ID}.escolhaDeMagia`, { magias: [magia.name] });
			itens.push(magia);
		}
	}

	const tamanho = e.tamanho.uuid ? await dadosDoItem(e.tamanho.uuid) : itemMedio(chassi.img);
	if (!tamanho) throw new Error(`o tamanho ${e.tamanho.nome} não está nos compêndios.`);
	marcar(tamanho, "tamanho");
	itens.push(tamanho);
	return itens;
}
