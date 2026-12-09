import { MODULE_ID } from "../constants.mjs";
import { TABELAS } from "../migracao/tesouro-dados.mjs";
import { warn, wrap } from "../util.mjs";
import { aprimoramento, MAX_ENCANTOS, MAX_MELHORIAS, opcoesDaVaga, pecasDosMateriais, problemas, tiposDoItem } from "../melhorias/regras.mjs";
import { ENCANTO_CD, ENCANTO_PRECO, MELHORIA_PRECO, contarEncantos, contarMelhorias, contextoDoItem, precoDoMaterial, precoSemMelhorias, upgradesDoItem } from "./melhorias.mjs";

/**
 * Fabricação (JdA p. 121–122, 164–167, 333–334, 341):
 * - matéria-prima: 1/3 do preço; tempo: 1 dia (consumíveis), 1 semana (comuns), 1 mês (superiores e
 *   mágicos); CD 15 (simples) ou 20 (complexos); sem instrumentos de ofício, –5; consumíveis: –5 para duas
 *   unidades;
 * - melhorias (Tabela 3-7): +T$ 300/3.000/9.000/18.000 (total) e CD +5 cada; material especial conta como
 *   melhoria e soma o preço da Tabela 3-9;
 * - encantos (Tabela 8-7): +T$ 18.000/36.000/72.000 e CD +10/15/20; específicos: CD 30/40/50; sacrifica 1/2/3
 *   PM (menor, médio, maior);
 * - poções: T$ 30 × PM², CD 20 + PM, 1 dia, sem gastar PM;
 * - pergaminhos (Escrever Pergaminho, JdA p. 131 e 333): qualquer magia conhecida, Ofício (escriba), T$ 30 × PM²,
 *   CD 20 + PM, 1 dia, sem aprimoramentos (só ao ativar). Tinta do Mago também escreve e, com Escrever Pergaminho,
 *   paga metade; Copista (Deuses de Arton) também escreve e, com Escrever Pergaminho, faz dois de uma vez.
 * O sistema só tinha o botão de preparar poção, que gastava os PM da magia, não cobrava nem testava nada; para
 * pergaminho não havia nada.
 * Correção: o botão de preparar poção cobra a matéria-prima, rola Ofício (alquimista) contra 20 + PM e não
 * gasta PM; a ficha de cada item ganha o botão "Fabricar", com custo, CD, tempo e PM sacrificados, o teste
 * do Ofício certo e os modificadores encontrados na ficha (Aprendiz de Drogadora, Metalurgia Hobgoblin,
 * Armeiro Armado, Tinta do Mago, Síntese Rápida, Gênio Inovador, Toque de Esmeralda, Golpe de Gênio, Prata
 * da Casa, Virtude do Forjador, Engenhoso, Artesão Criativo, instrumentos de ofício). O livro não diz o que
 * acontece na falha (fora "falhar por 5 estraga o item" ao acrescentar melhoria): a matéria-prima só é
 * cobrada no sucesso, e o mestre decide.
 * Acrescentar melhorias a um item que já existe (p. 167, "Fabricando itens superiores"): escolhe na própria janela
 * o material, a melhoria ou o encanto (com o que o livro não deixa desabilitado, como na aba Aprimoramentos), paga 1/3 da diferença
 * de preço para o novo número de melhorias, testa contra a CD desse número e, se falhar por 5 ou mais, estraga
 * o item. Itens encantados "funcionam como itens superiores" (p. 334): o mesmo vale para acrescentar encantos.
 * A conta parte do preço sem melhorias (o preço do item acompanha as melhorias, em melhorias.mjs), conta os
 * efeitos de melhoria desligados também, e Energética, Magnífica, Lancinante e Guardião contam dois encantos
 * com o pré-requisito dentro. Armas e armaduras específicas do livro são itens maiores (p. 334).
 */
const OFICIOS = { alfa: "Ofício (alfaiate)", alqu: "Ofício (alquimista)", arme: "Ofício (armeiro)", arte: "Ofício (artesão)", cozi: "Ofício (cozinheiro)", enge: "Ofício (engenhoqueiro)", escriba: "Ofício (escriba)" };

const normal = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tem = (actor, nome) => actor?.items?.some((i) => i.name === nome) ?? false;

/** Categoria de item mágico específico pela tabela de tesouro em que ele está. */
function categoriaPelaTabela(item) {
	const uuid = item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? item.uuid;
	for (const [chave, categoria] of [["acessoriosMenores", "menor"], ["acessoriosMedios", "medio"], ["acessoriosMaiores", "maior"]]) {
		if (TABELAS[chave]?.resultados.some((r) => r.documentUuid === uuid)) return categoria;
	}
	return null;
}

function ehEspecifico(item) {
	const uuid = item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";
	return /equipamentos-magicos/.test(uuid) || item.system?.tipo === "acessorio" || Boolean(categoriaPelaTabela(item));
}

/** O que o livro diz para fabricar este item (sem modificadores). */
export function baseDaFabricacao(item) {
	const s = item.system ?? {};
	const tipoEq = s.tipo;
	let oficio = "arte";
	let cd = 15;
	let tempo = "1 semana";
	let consumivel = false;
	let classe = null;
	if (item.type === "arma") {
		oficio = "arme";
		cd = s.proficiencia === "simples" ? 15 : 20;
		classe = "arma";
	} else if (item.type === "equipamento") {
		if (tipoEq === "leve") [oficio, cd, classe] = ["arme", 15, "armaduraLeve"];
		else if (tipoEq === "pesada") [oficio, cd, classe] = ["arme", 20, "armaduraPesada"];
		else if (tipoEq === "escudo") [oficio, cd, classe] = ["arme", 15, "escudo"];
		else if (tipoEq === "esoterico") [oficio, cd, classe] = ["arte", 20, "esoterico"];
		else if (tipoEq === "ferramenta") [oficio, cd] = ["arte", 20];
		else if (tipoEq === "traje") [oficio, cd] = ["alfa", 20];
	} else if (item.type === "consumivel") {
		consumivel = true;
		tempo = "1 dia";
		if (s.tipo === "potion") [oficio, cd] = ["alqu", 20 + Math.max(1, Math.round(Math.sqrt((Number(s.preco) || 30) / 30)))];
		else if (s.tipo === "scroll") [oficio, cd] = ["escriba", 20 + Math.max(1, Math.round(Math.sqrt((Number(s.preco) || 30) / 30)))];
		else if (s.tipo === "food") [oficio, cd, tempo] = ["cozi", 15, "1 hora"];
		else if (s.tipo === "ammo") [oficio, cd] = ["arme", 15];
		else [oficio, cd] = ["alqu", /veneno|pe[cç]onha|n[eé]voa t[oó]xica|bruma|beladona|cicuta|riso de nimb|po de lich|essencia de sombra/i.test(normal(item.name)) ? 20 : 15];
	}
	// Efeito de melhoria desligado (opção do ataque, por exemplo) continua sendo melhoria do item.
	const upgrades = item.effects?.filter((e) => e.system?.upgrade?.type) ?? [];
	const melhorias = upgrades.filter((e) => ["improvement", "material"].includes(e.system.upgrade.type));
	const materiais = upgrades.filter((e) => e.system.upgrade.type === "material");
	const encantos = upgrades.filter((e) => e.system.upgrade.type === "enchantment");
	const u = upgradesDoItem(item);
	const nMelhorias = contarMelhorias(u);
	const nEncantos = contarEncantos(u);
	return { oficio, cd, tempo, consumivel, classe, melhorias, materiais, encantos, nMelhorias, nEncantos, especifico: !consumivel && ehEspecifico(item) };
}

/** Categoria padrão de um item mágico específico: armas e armaduras específicas do livro são maiores (p. 334). */
function categoriaPadrao(item) {
	return categoriaPelaTabela(item) ?? (item.type === "arma" || ["leve", "pesada", "escudo"].includes(item.system?.tipo) ? "maior" : "medio");
}

/** Custo, CD, tempo e PM com as opções da janela. */
function calcular(item, actor, op) {
	const b = baseDaFabricacao(item);
	if (op.modo === "acrescentar") return calcularAcrescimo(item, actor, op, b);
	const precoBase = b.especifico ? Number(item.system?.preco) || 0 : precoSemMelhorias(item);
	const notas = [];
	let cd = b.cd;
	let preco = precoBase;
	let tempo = b.tempo;
	let pmSacrificio = 0;
	let multiplicadorCusto = 1 / 3;
	if (b.especifico && op.categoria) {
		cd = { menor: 30, medio: 40, maior: 50 }[op.categoria];
		pmSacrificio = { menor: 1, medio: 2, maior: 3 }[op.categoria];
		tempo = "1 mês";
	} else {
		const esmeraldas = op.toqueEsmeralda ? b.melhorias.filter((m) => /^(banhad|cravejad)/i.test(m.name)).length : 0;
		const n = Math.min(4, Math.max(0, b.nMelhorias - esmeraldas - (op.genioInovador ? 1 : 0)));
		let precoMelhorias = MELHORIA_PRECO[n];
		if (op.melhoriaUmQuarto && precoMelhorias) {
			precoMelhorias = precoMelhorias * (3 / 4);
			notas.push("melhorias a 1/4 do preço");
		}
		const precoMaterial = precoDoMaterial(upgradesDoItem(item), b.classe);
		notas.push(...notasDasPecas(contextoDoItem(item), upgradesDoItem(item)));
		const ne = Math.min(3, b.nEncantos);
		preco = precoBase + precoMelhorias + precoMaterial + ENCANTO_PRECO[ne] + esmeraldas * 100 * 3;
		cd = b.cd + 5 * n + ENCANTO_CD[ne];
		if (n || ne) tempo = "1 mês";
		pmSacrificio = ne;
		if (esmeraldas) notas.push("Toque de Esmeralda: banhado/cravejado por T$ 100, sem contar como melhoria");
	}
	if (op.drogadora && (item.type === "consumivel" && ["alchemy", "potion"].includes(item.system?.tipo))) {
		multiplicadorCusto = 1 / 4;
		notas.push("Aprendiz de Drogadora: matéria-prima a 1/4");
	}
	if (op.tintaDoMago && item.system?.tipo === "scroll") {
		multiplicadorCusto /= 2;
		notas.push("Tinta do Mago + Escrever Pergaminho: metade do custo");
	}
	if (op.golpeDeGenio && tempo === "1 mês") tempo = "1 semana (Golpe de Gênio)";
	if (op.prataDaCasa && item.type === "arma" && item.system?.proficiencia === "fogo" && !pmSacrificio) tempo = "1 semana (Prata da Casa)";
	if (op.virtudeForjador && item.type === "arma" && tempo === "1 mês" && !pmSacrificio) tempo = "2 semanas (Virtude do Forjador)";
	const unidades = b.consumivel ? Number(op.unidades) || 1 : 1;
	const penalidadeUnidades = unidades > 1 && !op.sinteseRapida ? -5 : 0;
	const custo = emTibares(preco * multiplicadorCusto * unidades);
	return { ...b, preco, cd, tempo, pmSacrificio, custo, unidades, penalidadeUnidades, notas };
}

/** Efeitos de melhoria, material ou encanto do item, na ordem da ficha. */
const efeitosDeMelhoria = (item) => item.effects?.filter((e) => e.system?.upgrade?.type) ?? [];

/** Lista das escolhas, tipo do efeito e campo da janela. */
const LISTAS = [
	{ lista: "materiais", tipo: "material", campo: "material", nome: "material especial", rotulo: "Material especial" },
	{ lista: "melhorias", tipo: "improvement", campo: "melhoria", nome: "melhoria", rotulo: "Melhoria" },
	{ lista: "encantos", tipo: "enchantment", campo: "encanto", nome: "encanto", rotulo: "Encanto" }
];
const NOME_DO_TIPO = Object.fromEntries(LISTAS.map((l) => [l.tipo, l.nome]));

/** Aprimoramentos do compêndio que este item aceita, de um tipo (os marcados em Avançado ou os do tipo do item). */
function catalogoDoItem(item, tipo) {
	const marcados = [...(item.system?.upgrades?.itemType ?? [])];
	const tipos = marcados.length ? marcados : tiposDoItem(contextoDoItem(item));
	return (CONFIG.upgradeEffects ?? []).filter((e) => e.type === tipo && tipos.some((t) => e.itemType?.has?.(t))).map((e) => ({ nome: e.name, uuid: e.uuid }));
}

/** Arma ou equipamento que aceita aprimoramento (ou já tem algum). */
function podeAcrescentar(item) {
	if (!["arma", "equipamento"].includes(item?.type) || !item.system?.upgrades) return false;
	return efeitosDeMelhoria(item).length > 0 || LISTAS.some((l) => catalogoDoItem(item, l.tipo).length > 0);
}

/** As escolhas do item com o que foi escolhido na janela (material, melhoria e encanto, nesta ordem). */
function comEscolhidos(item, u, op) {
	const catalogo = new Map((CONFIG.upgradeEffects ?? []).map((e) => [e.uuid, e]));
	const depois = { melhorias: [...u.melhorias], materiais: [...u.materiais], encantos: [...u.encantos] };
	const escolhidos = [];
	for (const l of LISTAS) {
		const e = op[l.campo] ? catalogo.get(op[l.campo]) : null;
		if (!e) continue;
		const a = aprimoramento(e.name, e.uuid);
		depois[l.lista].push(a);
		escolhidos.push({ ...a, tipo: l.tipo, nomeDoTipo: l.nome });
	}
	return { depois, escolhidos };
}

/** Acrescentar melhorias (ou encantos) a este item: 1/3 da diferença de preço, CD do novo número (p. 167). */
function calcularAcrescimo(item, actor, op, b) {
	const novas = new Set(op.novas ?? []);
	const todos = efeitosDeMelhoria(item);
	const agora = upgradesDoItem(item);
	const antes = upgradesDoItem({ effects: todos.filter((e) => !novas.has(e.id)) });
	const { depois, escolhidos } = comEscolhidos(item, agora, op);
	const nA = Math.min(4, contarMelhorias(antes));
	const nD = Math.min(4, contarMelhorias(depois));
	const eA = Math.min(3, contarEncantos(antes));
	const eD = Math.min(3, contarEncantos(depois));
	const notas = [];
	let difMelhorias = MELHORIA_PRECO[nD] - MELHORIA_PRECO[nA];
	if (op.melhoriaUmQuarto && difMelhorias) {
		difMelhorias *= 3 / 4;
		notas.push("melhorias a 1/4 do preço");
	}
	const difMaterial = precoDoMaterial(depois, b.classe) - precoDoMaterial(antes, b.classe);
	const difEncantos = ENCANTO_PRECO[eD] - ENCANTO_PRECO[eA];
	let tempo = "1 mês";
	const pmSacrificio = Math.max(0, eD - eA);
	if (op.golpeDeGenio) tempo = "1 semana (Golpe de Gênio)";
	else if (op.virtudeForjador && item.type === "arma" && !pmSacrificio) tempo = "2 semanas (Virtude do Forjador)";
	const preco = difMelhorias + difMaterial + difEncantos;
	const custo = emTibares(Math.max(0, preco) / 3);
	const cd = b.cd + 5 * nD + ENCANTO_CD[eD];
	const itens = [
		...todos.filter((e) => novas.has(e.id)).map((e) => ({ nome: e.name, nomeDoTipo: NOME_DO_TIPO[e.system.upgrade.type] })),
		...escolhidos
	];
	const ctx = { ...contextoDoItem(item), fabricando: true };
	const jaHavia = new Set(problemas(ctx, agora));
	const erros = escolhidos.length ? problemas(ctx, depois).filter((p) => !jaHavia.has(p)) : [];
	const materiaisAntes = new Set(antes.materiais.map((m) => m.chave));
	notas.push(...notasDasPecas(ctx, { ...depois, materiais: depois.materiais.filter((m) => !materiaisAntes.has(m.chave)) }));
	return {
		...b,
		acrescimo: { itens, nomes: itens.map((i) => i.nome), escolhidos, nA, nD, eA, eD, erros },
		preco,
		cd,
		tempo,
		pmSacrificio,
		custo,
		unidades: 1,
		penalidadeUnidades: 0,
		notas
	};
}

/** Material raro não tem preço: o item pede peças dele (couro de dragão, quitina razza…). */
function notasDasPecas(ctx, u) {
	return pecasDosMateriais(ctx, u).map(({ nome, pecas }) =>
		pecas ? `${nome} é raro e não se compra: exige ${pecas} peça${pecas > 1 ? "s" : ""} do material` : `${nome} é raro e não se compra`
	);
}

/** Arredonda para cima até o TC (T$ 0,1), a menor moeda. */
function emTibares(valor) {
	return Math.ceil(valor * 10 - 1e-6) / 10;
}

/* -------------------------------------------- dinheiro */

export function dinheiroTotal(actor) {
	const d = actor.system?.dinheiro ?? {};
	return (Number(d.tp) || 0) + 10 * (Number(d.to) || 0) + (Number(d.tc) || 0) / 10;
}

export async function pagar(actor, valor) {
	const total = dinheiroTotal(actor);
	if (total + 1e-9 < valor) return false;
	const d = actor.system.dinheiro;
	let resto = Math.round((total - valor) * 10) / 10;
	const to = Math.min(Number(d.to) || 0, Math.floor(resto / 10));
	resto -= to * 10;
	const tp = Math.floor(resto + 1e-9);
	const tc = Math.round((resto - tp) * 10);
	await actor.update({ "system.dinheiro.to": to, "system.dinheiro.tp": tp, "system.dinheiro.tc": tc });
	return true;
}

/* -------------------------------------------- teste */

function chaveDaPericia(actor, oficio, artesaoCriativo) {
	if (artesaoCriativo && oficio !== "arte") return "arte";
	if (oficio !== "escriba") return oficio;
	const custom = Object.entries(actor.system.pericias ?? {}).find(([, p]) => /escriba/i.test(p.label ?? ""));
	return custom?.[0] ?? "arte";
}

function bonusDeInstrumentos(actor) {
	const temInstrumento = actor.items.some((i) => /^instrumentos (de of[ií]cio|da celeridade)|pena da cria[cç][aã]o|frigideira do chef/i.test(i.name));
	if (tem(actor, "Engenhoso")) return temInstrumento ? 2 : 0;
	return temInstrumento ? 0 : -5;
}

async function testar(actor, chave, cd, bonus) {
	const UsageConfig = game.settings.get("tormenta20", "UsageConfig");
	const teste = await actor.rollPericia(chave, { event: { shiftKey: UsageConfig !== "default" }, message: false });
	if (!teste) return null;
	const total = teste.total + bonus;
	const natural = teste.dice?.find((d) => d.faces === 20)?.total;
	const passou = natural === 20 || (natural !== 1 && total >= cd);
	// 1 e 20 naturais decidem o teste (JdA, "Sucessos e falhas automáticos").
	const automatico = natural === 1 && total >= cd ? " (1 natural: falha automática)" : natural === 20 && total < cd ? " (20 natural: sucesso automático)" : "";
	return { teste, total, passou, automatico };
}

/* -------------------------------------------- janela */

function opcoesPadrao(actor) {
	return {
		drogadora: tem(actor, "Aprendiz de Drogadora"),
		melhoriaUmQuarto: (tem(actor, "Metalurgia Hobgoblin") || tem(actor, "Armeiro Armado")) && tem(actor, "Fabricar Item Superior"),
		tintaDoMago: tem(actor, "Tinta do Mago") && tem(actor, "Escrever Pergaminho"),
		sinteseRapida: tem(actor, "Síntese Rápida"),
		genioInovador: tem(actor, "Gênio Inovador"),
		toqueEsmeralda: tem(actor, "Toque de Esmeralda"),
		golpeDeGenio: false,
		prataDaCasa: tem(actor, "Prata da Casa"),
		virtudeForjador: tem(actor, "Virtude do Forjador"),
		artesaoCriativo: tem(actor, "Artesão Criativo")
	};
}

const ROTULOS = {
	drogadora: "Aprendiz de Drogadora (1/4 em alquímicos e poções)",
	melhoriaUmQuarto: "Metalurgia Hobgoblin / Armeiro Armado (melhorias a 1/4)",
	tintaDoMago: "Tinta do Mago (pergaminho pela metade)",
	sinteseRapida: "Síntese Rápida (dobro de doses sem –5)",
	genioInovador: "Gênio Inovador (uma melhoria grátis)",
	toqueEsmeralda: "Toque de Esmeralda (banhado/cravejado por T$ 100)",
	golpeDeGenio: "Golpe de Gênio (1 semana, 1×/aventura)",
	prataDaCasa: "Prata da Casa (arma de fogo em 1 semana)",
	virtudeForjador: "Virtude do Forjador (metade do tempo)",
	artesaoCriativo: "Artesão Criativo (Ofício artesão para tudo)"
};

function resumo(item, actor, op) {
	const r = calcular(item, actor, op);
	const chave = chaveDaPericia(actor, r.oficio, op.artesaoCriativo);
	const instrumentos = bonusDeInstrumentos(actor);
	const bonus = instrumentos + r.penalidadeUnidades + (Number(op.bonus) || 0);
	return { ...r, chave, bonus, instrumentos };
}

const esc = (texto) => foundry.utils.escapeHTML(String(texto ?? ""));
const tibares = (valor) => `T$ ${Number(valor || 0).toLocaleString("pt-BR")}`;

/** Ofício que o teste usa (Artesão Criativo troca pelo de artesão). */
function nomeDaPericia(r, actor) {
	return OFICIOS[r.chave] ?? actor.system?.pericias?.[r.chave]?.label ?? OFICIOS[r.oficio];
}

function htmlDoResumo(r, actor) {
	const avisos = [];
	if (r.melhorias.length && !["Fabricar Item Superior", "Virtude do Forjador", "Metalurgia Hobgoblin", "Armeiro Armado", "Ofício do Mosteiro"].some((n) => tem(actor, n))) avisos.push("itens superiores exigem Fabricar Item Superior (ou poder parecido)");
	if ((r.nEncantos || r.especifico) && !["Fabricar Item Mágico", "Encantar Itens Menores", "Encantar Itens Médios", "Encantar Itens Maiores", "Artista das Armas"].some((n) => tem(actor, n))) avisos.push("itens mágicos exigem Fabricar Item Mágico (ou poder parecido)");
	const a = r.acrescimo;
	const notas = [...r.notas];
	let topo = "";
	if (a) {
		if (a.itens.length) {
			const itens = a.itens.map((i) => `<strong>${esc(i.nome)}</strong> (${esc(i.nomeDoTipo)})`).join(", ");
			const encantos = a.eD !== a.eA ? `, encantos ${a.eA} → ${a.eD}` : "";
			topo = `<p class="t20c-fab-acrescimo">Acrescentar ${itens}. Melhorias ${a.nA} → ${a.nD}${encantos}.</p>`;
			notas.push("falhar por 5 ou mais estraga o item (p. 167)");
		} else topo = `<p class="t20c-fab-acrescimo vazio">Escolha acima o que acrescentar.</p>`;
		avisos.push(...a.erros);
	}
	const sinal = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
	const partes = [];
	if (r.instrumentos) partes.push(`${sinal(r.instrumentos)} ${r.instrumentos < 0 ? "sem instrumentos de ofício" : "instrumentos (Engenhoso)"}`);
	if (r.penalidadeUnidades) partes.push(`${sinal(r.penalidadeUnidades)} por mais de uma unidade`);
	const outros = r.bonus - r.instrumentos - r.penalidadeUnidades;
	if (outros) partes.push(`${sinal(outros)} outros`);
	const bonus = partes.length > 1 ? `, ${sinal(r.bonus)} (${partes.join(", ")})` : partes.length ? `, ${partes[0]}` : "";
	const base = `${a ? "diferença de preço" : "preço"} ${tibares(r.preco)}${r.unidades > 1 ? `, ${r.unidades} unidades` : ""}`;
	return `${topo}<dl class="t20c-fab-conta">
		<dt>Teste</dt><dd>${esc(nomeDaPericia(r, actor))} contra CD <strong>${r.cd}</strong>${bonus}</dd>
		<dt>Matéria-prima</dt><dd><strong>${tibares(r.custo)}</strong> (${base})</dd>
		<dt>Tempo</dt><dd>${esc(r.tempo)}</dd>
		${r.pmSacrificio ? `<dt>PM sacrificados</dt><dd>${r.pmSacrificio}</dd>` : ""}
	</dl>${notas.length ? `<p class="t20c-fab-nota">${esc(notas.join("; "))}</p>` : ""}${avisos.length ? `<p class="t20c-fab-aviso">${esc(avisos.join("; "))}</p>` : ""}`;
}

/** Uma vaga por tipo (material, melhoria, encanto), com o que não vale desabilitado e o motivo, como na aba. */
function htmlDasVagas(item, op) {
	const ctx = { ...contextoDoItem(item), fabricando: true };
	const u = upgradesDoItem(item);
	let atual = u;
	const linhas = [];
	for (const l of LISTAS) {
		const catalogo = catalogoDoItem(item, l.tipo);
		if (!catalogo.length) continue;
		let cheia = "";
		const aceitaPrata = l.lista === "materiais" && catalogo.some((c) => normal(c.nome) === "prata");
		if (l.lista === "materiais" && (u.materiais.length >= 2 || (u.materiais.length && !aceitaPrata)))
			cheia = `já tem ${u.materiais.map((m) => m.nome).join(", ")}`;
		else if (l.lista === "melhorias" && contarMelhorias(atual) >= MAX_MELHORIAS) cheia = "já são quatro melhorias";
		else if (l.lista === "encantos" && ctx.especifico) cheia = "item específico não recebe encantos";
		else if (l.lista === "encantos" && contarEncantos(atual) >= MAX_ENCANTOS) cheia = "já são três encantos";
		const opcoes = cheia ? [] : opcoesDaVaga(ctx, atual, l.tipo, atual[l.lista].length, catalogo);
		const escolhido = opcoes.find((o) => o.value === op[l.campo] && !o.disabled);
		const html = opcoes.map((o) => `<option value="${esc(o.value)}"${o.disabled ? " disabled" : ""}${o === escolhido ? " selected" : ""}>${esc(o.label)}</option>`).join("");
		linhas.push(`<div class="form-group${cheia ? " cheia" : ""}"><label>${l.rotulo}</label><div class="form-fields"><select name="${l.campo}"${cheia ? " disabled" : ""}><option value="">${esc(cheia || "nenhum")}</option>${html}</select></div></div>`);
		// O escolhido conta para as vagas seguintes (material ocupa uma melhoria).
		if (escolhido) atual = { ...atual, [l.lista]: [...atual[l.lista], aprimoramento(catalogo.find((c) => c.uuid === escolhido.value).nome, escolhido.value)] };
	}
	return linhas.join("") || `<p class="hint">Nenhum aprimoramento do compêndio serve para este item.</p>`;
}

async function abrirFabricacao(item, actor) {
	actor ??= item.actor ?? canvas.tokens?.controlled?.[0]?.actor ?? game.user.character;
	if (!actor) return ui.notifications.warn("Selecione quem vai fabricar.");
	const efeitos = efeitosDeMelhoria(item);
	const confirmadas = item.flags?.[MODULE_ID]?.melhoriasConfirmadas;
	const novasPadrao = Array.isArray(confirmadas) ? efeitos.filter((e) => !confirmadas.includes(e._stats?.compendiumSource ?? e.id)).map((e) => e.id) : [];
	const acrescentavel = podeAcrescentar(item);
	const op = { ...opcoesPadrao(actor), unidades: 1, bonus: 0, categoria: categoriaPadrao(item), adicionar: true, modo: acrescentavel && novasPadrao.length ? "acrescentar" : "novo", novas: novasPadrao };
	const base = baseDaFabricacao(item);
	const modo = (valor, icone, texto) =>
		`<label><input type="radio" name="modo" value="${valor}"${op.modo === valor ? " checked" : ""}><span><i class="fas ${icone}"></i> ${texto}</span></label>`;
	const noItem = efeitos.length
		? `<div class="t20c-fab-no-item"><p class="hint">No item agora. Marque o que você já pôs na aba Aprimoramentos e ainda não foi fabricado.</p>
			${efeitos.map((e) => `<label class="t20c-fab-chip"><input type="checkbox" name="nova" value="${e.id}"${novasPadrao.includes(e.id) ? " checked" : ""}> ${esc(e.name)} <small>${NOME_DO_TIPO[e.system.upgrade.type]}</small></label>`).join("")}</div>`
		: `<p class="hint">O item ainda não tem aprimoramentos.</p>`;
	const opcoesHtml = Object.entries(ROTULOS)
		.map(([k, rotulo]) => `<label class="checkbox"><input type="checkbox" name="${k}" ${op[k] ? "checked" : ""}> ${rotulo}</label>`)
		.join("");
	const categorias = ["menor", "medio", "maior"].map((c) => `<option value="${c}"${op.categoria === c ? " selected" : ""}>${c === "medio" ? "médio" : c}</option>`).join("");
	const conteudo = `<div class="t20c-fabricar" data-modo="${op.modo}">
		<header class="t20c-fab-cabecalho">
			<img src="${esc(item.img)}" alt="">
			<div><h3>${esc(item.name)}</h3><p>${esc(actor.name)} · dinheiro ${tibares(dinheiroTotal(actor))}</p></div>
		</header>
		${acrescentavel ? `<div class="t20c-fab-modos">${modo("novo", "fa-hammer", "Fabricar outro igual")}${modo("acrescentar", "fa-gem", "Acrescentar aprimoramento")}</div>` : ""}
		${acrescentavel ? `<fieldset class="t20c-fab-acrescentar"><legend>Acrescentar ao item</legend>${noItem}<div class="t20c-fab-vagas"></div></fieldset>` : ""}
		<fieldset class="t20c-fab-teste"><legend>Teste</legend>
			${base.especifico ? `<div class="form-group so-novo"><label>Categoria do item mágico</label><div class="form-fields"><select name="categoria">${categorias}</select></div></div>` : ""}
			${base.consumivel ? `<div class="form-group so-novo"><label>Unidades</label><div class="form-fields"><input type="number" name="unidades" value="1" min="1" max="10"></div></div>` : ""}
			<div class="form-group"><label>Outros bônus no teste</label><div class="form-fields"><input type="number" name="bonus" value="0"></div><p class="hint">Ajuda de outro personagem, itens, magias.</p></div>
			<details class="t20c-fab-poderes"><summary>Poderes que mudam a fabricação <span class="contagem"></span></summary><div class="t20c-fab-grade">${opcoesHtml}</div></details>
		</fieldset>
		<label class="checkbox t20c-adicionar so-novo"><input type="checkbox" name="adicionar" checked> Pôr o item fabricado no inventário</label>
		<div class="t20c-fab-resumo"></div>
	</div>`;
	const ler = (raiz) => {
		const campo = (nome) => raiz?.querySelector?.(`[name="${nome}"]`);
		const novo = { ...op };
		for (const k of Object.keys(ROTULOS)) novo[k] = Boolean(campo(k)?.checked);
		novo.unidades = Number(campo("unidades")?.value) || 1;
		novo.bonus = Number(campo("bonus")?.value) || 0;
		novo.categoria = campo("categoria")?.value ?? op.categoria;
		novo.adicionar = Boolean(campo("adicionar")?.checked);
		novo.modo = raiz?.querySelector?.('input[name="modo"]:checked')?.value ?? "novo";
		novo.novas = [...(raiz?.querySelectorAll?.('input[name="nova"]:checked') ?? [])].map((i) => i.value);
		for (const l of LISTAS) novo[l.campo] = campo(l.campo)?.value || "";
		return novo;
	};
	const dialogo = new foundry.applications.api.DialogV2({
		classes: ["t20c-fabricacao"],
		window: { title: `Fabricar: ${item.name}`, icon: "fas fa-hammer" },
		position: { width: 500 },
		content: conteudo,
		buttons: [
			{ action: "fabricar", label: "Testar e pagar", icon: "fas fa-dice-d20", default: true, callback: (event, button, dialog) => ler(dialog?.element ?? button.form) },
			{ action: "cancelar", label: "Cancelar" }
		],
		submit: async (escolha) => {
			if (!escolha || escolha === "cancelar") return;
			await executar(item, actor, escolha).catch((error) => warn("Falha na fabricação.", error));
		}
	});
	await dialogo.render({ force: true });
	const raiz = dialogo.element;
	const caixa = raiz.querySelector(".t20c-fabricar");
	const vagas = raiz.querySelector(".t20c-fab-vagas");
	const atualizar = (event) => {
		let atual = ler(raiz);
		caixa.dataset.modo = atual.modo;
		// Refaz as vagas quando muda algo nelas: o que se escolhe numa muda o que vale nas outras.
		if (vagas && (!event || event.target?.closest?.(".t20c-fab-acrescentar"))) {
			vagas.innerHTML = htmlDasVagas(item, atual);
			atual = ler(raiz);
		}
		const marcados = Object.keys(ROTULOS).filter((k) => atual[k]).length;
		const contagem = raiz.querySelector(".t20c-fab-poderes .contagem");
		if (contagem) contagem.textContent = marcados ? `(${marcados} ${marcados === 1 ? "marcado" : "marcados"})` : "";
		const alvo = raiz.querySelector(".t20c-fab-resumo");
		if (alvo) alvo.innerHTML = htmlDoResumo(resumo(item, actor, atual), actor);
		dialogo.setPosition({ height: "auto" });
	};
	raiz.addEventListener("change", atualizar);
	raiz.addEventListener("input", (event) => {
		if (event.target?.type === "number") atualizar(event);
	});
	atualizar();
}

async function executar(item, actor, op) {
	if (op.modo === "acrescentar") return acrescentar(item, actor, op);
	const r = resumo(item, actor, op);
	if (dinheiroTotal(actor) + 1e-9 < r.custo) return ui.notifications.warn(`${actor.name} não tem ${tibares(r.custo)} para a matéria-prima.`);
	const resultado = await testar(actor, r.chave, r.cd, r.bonus);
	if (!resultado) return;
	const linhas = [`${nomeDaPericia(r, actor)}: ${resultado.total} contra CD ${r.cd}${resultado.automatico}. ${resultado.passou ? "Fabricou." : "Não conseguiu (o livro não diz o que se perde; nada foi cobrado)."}`];
	// O dinheiro pode ter mudado durante o teste: sem pagar, nada é fabricado.
	if (resultado.passou && !(await pagar(actor, r.custo))) return ui.notifications.warn(`${actor.name} não tem mais ${tibares(r.custo)} para a matéria-prima: nada foi fabricado.`);
	if (resultado.passou) {
		linhas.push(`Matéria-prima: ${tibares(r.custo)}. Tempo: ${r.tempo}.`);
		if (r.pmSacrificio) linhas.push(await sacrificarPm(actor, item, r.pmSacrificio));
		if (op.adicionar) {
			if (r.consumivel && item.actor === actor) await item.update({ "system.qtd": (Number(item.system.qtd) || 0) + r.unidades });
			else {
				const dados = item.toObject();
				delete dados._id;
				if (r.consumivel) dados.system.qtd = r.unidades;
				foundry.utils.setProperty(dados, `flags.${MODULE_ID}.fabricadoPor`, actor.uuid);
				const confirmadas = efeitosDeMelhoria(item).map((e) => e._stats?.compendiumSource ?? e.id);
				if (confirmadas.length) foundry.utils.setProperty(dados, `flags.${MODULE_ID}.melhoriasConfirmadas`, confirmadas);
				await actor.createEmbeddedDocuments("Item", [dados]);
			}
		}
	}
	await resultado.teste.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Fabricar ${item.name}: ${linhas.join(" ")}` });
}

/** PM sacrificados por item mágico (voltam se o item for destruído: o efeito é apagado). */
async function sacrificarPm(actor, item, pm) {
	await actor.createEmbeddedDocuments("ActiveEffect", [
		{
			name: `PM sacrificados: ${item.name}`,
			img: item.img,
			type: "base",
			system: { changes: [{ key: "system.attributes.pm.bonus.total", type: "add", value: String(-pm), phase: "initial", priority: null }] },
			flags: { [MODULE_ID]: { fonte: "sempre", pmSacrificados: item.uuid } }
		}
	]);
	return `Sacrificou ${pm} PM (voltam se o item for destruído: apague o efeito).`;
}

/** Tira do item as melhorias marcadas como novas (o sistema apaga os efeitos e o preço volta). */
async function tirarNovas(item, novas) {
	const uuids = new Set(efeitosDeMelhoria(item).filter((e) => novas.includes(e.id)).map((e) => e._stats?.compendiumSource).filter(Boolean));
	const fonte = item._source.system?.upgrades ?? {};
	const mudancas = {};
	for (const tipo of ["improvement", "material", "enchantment"]) {
		const lista = [...(fonte[tipo] ?? [])];
		const fica = lista.filter((u) => !uuids.has(u));
		if (fica.length !== lista.length) mudancas[`system.upgrades.${tipo}`] = fica;
	}
	if (Object.keys(mudancas).length) await item.update(mudancas);
}

/** Põe no item o que foi escolhido na janela: o sistema copia os efeitos e o preço acompanha. */
async function porEscolhidos(item, escolhidos) {
	if (!escolhidos.length) return;
	const fonte = item._source.system?.upgrades ?? {};
	const mudancas = {};
	for (const e of escolhidos) {
		const lista = (mudancas[`system.upgrades.${e.tipo}`] ??= [...(fonte[e.tipo] ?? [])]);
		if (!lista.includes(e.uuid)) lista.push(e.uuid);
	}
	await item.update(mudancas);
}

/** Acrescentar melhorias ou encantos a um item que já existe (JdA p. 167). */
async function acrescentar(item, actor, op) {
	const r = resumo(item, actor, op);
	const a = r.acrescimo;
	if (!a?.itens.length) return ui.notifications.warn("Escolha o que acrescentar ao item.");
	if (a.erros.length) return ui.notifications.warn(`${item.name}: ${a.erros.join("; ")}.`);
	if (dinheiroTotal(actor) + 1e-9 < r.custo) return ui.notifications.warn(`${actor.name} não tem ${tibares(r.custo)} para a matéria-prima.`);
	const resultado = await testar(actor, r.chave, r.cd, r.bonus);
	if (!resultado) return;
	const novas = a.itens.map((i) => `${i.nome} (${i.nomeDoTipo})`).join(", ");
	const linhas = [`${nomeDaPericia(r, actor)}: ${resultado.total} contra CD ${r.cd}${resultado.automatico}.`];
	const mensagem = () => resultado.teste.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Acrescentar a ${item.name}: ${linhas.join(" ")}` });
	if (resultado.passou) {
		if (!(await pagar(actor, r.custo))) return ui.notifications.warn(`${actor.name} não tem mais ${tibares(r.custo)} para a matéria-prima: nada foi acrescentado.`);
		await porEscolhidos(item, a.escolhidos);
		linhas.push(`Acrescentou ${novas}. Matéria-prima: ${tibares(r.custo)}. Tempo: ${r.tempo}.`);
		if (r.pmSacrificio) linhas.push(await sacrificarPm(actor, item, r.pmSacrificio));
		const confirmadas = new Set([...efeitosDeMelhoria(item).map((e) => e._stats?.compendiumSource ?? e.id), ...a.escolhidos.map((e) => e.uuid)]);
		await item.setFlag(MODULE_ID, "melhoriasConfirmadas", [...confirmadas]);
		await mensagem();
		return;
	}
	const falta = r.cd - resultado.total;
	const estragou = falta >= 5;
	linhas.push(estragou ? `Falhou por ${falta}: o item estragou (p. 167). Nada foi cobrado.` : `Não conseguiu: ${novas} não entrou no item. Nada foi cobrado.`);
	await mensagem();
	if (!estragou) return tirarNovas(item, op.novas);
	const apagar = await foundry.applications.api.DialogV2.confirm({
		window: { title: `${item.name} estragou` },
		content: `<p>O teste falhou por ${falta}. Pelo livro, falhar por 5 ou mais ao acrescentar melhoria estraga o item.</p><p>Apagar <strong>${esc(item.name)}</strong>? Não dá para desfazer. Se escolher manter, ${esc(novas)} não entra e o mestre decide o resto.</p>`,
		yes: { label: "Apagar o item" },
		no: { label: "Manter", default: true }
	});
	if (apagar) await item.delete();
	else await tirarNovas(item, op.novas);
}

/* -------------------------------------------- escrever pergaminho */

const PODERES_DE_PERGAMINHO = ["Escrever Pergaminho", "Tinta do Mago", "Copista"];
const podeEscrever = (actor) => PODERES_DE_PERGAMINHO.some((n) => tem(actor, n));
/** Magia cujo diálogo teve o botão "Escrever pergaminho" clicado (o sistema resolve o diálogo pelo botão de usar). */
let escrevendo = null;

/** Botão "Escrever pergaminho" no diálogo da magia, ao lado de usar (e de preparar poção). */
function botaoDeEscrever(app, html) {
	const item = app.item;
	if (item?.type !== "magia" || !item.actor || !(podeEscrever(item.actor) || game.user.isGM)) return;
	const raiz = app.element?.[0] ?? app.element ?? (html instanceof HTMLElement ? html : html?.[0]);
	const usar = raiz?.querySelector?.('.dialog-buttons button[data-button="use"]');
	const caixa = usar?.parentElement;
	if (!caixa || caixa.querySelector(".t20c-escrever")) return;
	const botao = document.createElement("button");
	botao.type = "button";
	botao.className = "dialog-button t20c-escrever";
	botao.innerHTML = '<i class="fas fa-scroll"></i> Escrever pergaminho';
	botao.dataset.tooltip = podeEscrever(item.actor) ? "Ofício (escriba), CD 20 + PM, 1 dia; sem aprimoramentos (JdA p. 131 e 333)" : "O personagem não tem Escrever Pergaminho (só o mestre vê este botão)";
	botao.addEventListener("click", (event) => {
		event.preventDefault();
		escrevendo = item;
		usar.click();
	});
	caixa.appendChild(botao);
}

/** Pergaminho com a magia: os dados dela, os aprimoramentos para quem a conhece usar ao ativar (JdA p. 341). */
function dadosDoPergaminho(magia, pm, unidades, actor) {
	const fonte = magia.toObject();
	const sys = foundry.utils.deepClone(fonte.system);
	sys.tipo = "scroll";
	sys.qtd = unidades;
	sys.espacos = 0.5;
	sys.preco = 30 * pm * pm;
	sys.ativacao = { ...(sys.ativacao ?? {}), custo: 0 };
	sys.rolled = [];
	return {
		name: `Pergaminho de ${magia.name}`,
		type: "consumivel",
		img: "systems/tormenta20/icons/itens/itens-magicos/pergaminho.webp",
		system: sys,
		effects: fonte.effects ?? [],
		flags: { [MODULE_ID]: { fabricadoPor: actor.uuid } }
	};
}

async function escreverPergaminho(magia) {
	const actor = magia.actor;
	const pm = Math.max(1, Number(magia.system?.ativacao?.custo) || 1);
	const tinta = tem(actor, "Tinta do Mago") && tem(actor, "Escrever Pergaminho");
	const unidades = tem(actor, "Copista") && tem(actor, "Escrever Pergaminho") ? 2 : 1;
	const custo = emTibares(30 * pm * pm * (1 / 3) * (tinta ? 1 / 2 : 1) * unidades);
	if (dinheiroTotal(actor) + 1e-9 < custo) return ui.notifications.warn(`${actor.name} não tem T$ ${custo} para a matéria-prima do pergaminho.`);
	const cd = 20 + pm;
	const chave = chaveDaPericia(actor, "escriba", false);
	const r = await testar(actor, chave, cd, bonusDeInstrumentos(actor));
	if (!r) return;
	const notas = [tinta ? "Tinta do Mago: metade do custo" : "", unidades > 1 ? "Copista: dois pergaminhos" : "", podeEscrever(actor) ? "" : "sem o poder Escrever Pergaminho (feito pelo mestre)"].filter(Boolean);
	const pericia = chave === "arte" ? "Ofício (artesão, no lugar de escriba)" : OFICIOS.escriba;
	await r.teste.toMessage({
		speaker: ChatMessage.getSpeaker({ actor }),
		flavor: `Escrever pergaminho de ${magia.name} (${pm} PM): ${pericia} ${r.total} contra CD ${cd}${r.automatico} — ${r.passou ? `escreveu ${unidades > 1 ? `${unidades} pergaminhos` : "o pergaminho"}; matéria-prima T$ ${custo}, 1 dia` : "não conseguiu (nada foi cobrado)"}${notas.length ? ` (${notas.join("; ")})` : ""}.`
	});
	if (!r.passou) return;
	if (!(await pagar(actor, custo))) return ui.notifications.warn(`${actor.name} não tem mais T$ ${custo} para a matéria-prima: o pergaminho não foi escrito.`);
	const dados = dadosDoPergaminho(magia, pm, unidades, actor);
	const existente = actor.items.find((i) => i.type === "consumivel" && i.system?.tipo === "scroll" && i.name === dados.name);
	if (existente) await existente.update({ "system.qtd": (Number(existente.system.qtd) || 0) + unidades });
	else await actor.createEmbeddedDocuments("Item", [dados]);
}

/* -------------------------------------------- preparar poção */

async function prepararPocao(item, resultado) {
	const actor = item.actor;
	const pm = Math.max(1, Number(item.system?.ativacao?.custo) || 1);
	const preco = 30 * pm * pm;
	const custo = emTibares(preco * (tem(actor, "Aprendiz de Drogadora") ? 1 / 4 : 1 / 3));
	if (dinheiroTotal(actor) + 1e-9 < custo) {
		ui.notifications.warn(`${actor.name} não tem T$ ${custo} para a matéria-prima da poção.`);
		return false;
	}
	const cd = 20 + pm;
	const chave = tem(actor, "Zelador dos Vinhedos") && !actor.system.pericias?.alqu?.treinado ? "cozi" : "alqu";
	const r = await testar(actor, chave, cd, bonusDeInstrumentos(actor));
	if (!r) return false;
	await r.teste.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Preparar poção de ${item.name} (${pm} PM): ${OFICIOS[chave]} ${r.total} contra CD ${cd}${r.automatico} — ${r.passou ? `preparou; matéria-prima T$ ${custo}, 1 dia` : "não conseguiu (nada foi cobrado)"}` });
	if (!r.passou) return false;
	if (!(await pagar(actor, custo))) {
		ui.notifications.warn(`${actor.name} não tem mais T$ ${custo} para a matéria-prima: a poção não foi preparada.`);
		return false;
	}
	return true;
}

export default {
	id: "fabricacao",
	name: "Fabricação: Preparar Poção, Escrever Pergaminho e botão Fabricar",
	hint: "Preparar poção cobra 1/3 do preço (T$ 30 × PM²), rola Ofício (alquimista) contra 20 + PM e não gasta PM (o sistema gastava os PM e não cobrava nada). Escrever pergaminho (botão no diálogo da magia, para quem tem Escrever Pergaminho, Tinta do Mago ou Copista): Ofício (escriba), mesma conta, sem aprimoramentos. A ficha de cada item ganha o botão Fabricar: custo, CD, tempo e PM sacrificados pelo livro (melhorias, materiais, encantos, específicos), o teste do Ofício certo e os modificadores da ficha (JdA p. 121–122, 164–167, 333–334).",
	init() {
		const fabricavel = (item) => item && ["arma", "equipamento", "consumivel", "tesouro"].includes(item.type);
		const fabricar = (item) => abrirFabricacao(item).catch((error) => warn("Falha ao abrir a fabricação.", error));
		Hooks.on("getItemSheetHeaderButtons", (app, buttons) => {
			const item = app.document ?? app.item;
			if (!fabricavel(item)) return;
			buttons.unshift({ label: "Fabricar", class: "t20c-fabricar", icon: "fas fa-hammer", onclick: () => fabricar(item) });
		});
		// Fichas de item em ApplicationV2 (quando o sistema migrar): o mesmo botão no menu do cabeçalho.
		Hooks.on("getHeaderControlsItemSheetV2", (app, controles) => {
			const item = app.document;
			if (!fabricavel(item)) return;
			controles.unshift({ label: "Fabricar", icon: "fas fa-hammer", action: "t20cFabricar", onClick: () => fabricar(item) });
		});
		Hooks.on("renderAbilityUseDialog", (app, html) => {
			try {
				botaoDeEscrever(app, html);
			} catch (error) {
				warn("Falha ao pôr o botão de escrever pergaminho.", error);
			}
		});
		wrap("tormenta20.applications.AbilityUseDialog.create", async function (wrapped, item, ...args) {
			escrevendo = null;
			const resultado = await wrapped(item, ...args);
			// Escrever pergaminho: fabrica e não lança a magia (sem PM, sem cartão).
			if (escrevendo && escrevendo === item) {
				escrevendo = null;
				if (resultado) await escreverPergaminho(item).catch((error) => warn("Falha ao escrever o pergaminho.", error));
				return null;
			}
			if (!resultado?.brew || item?.type !== "magia" || !item.actor) return resultado;
			try {
				const ok = await prepararPocao(item, resultado);
				if (!ok) return null;
				item.actor._t20cPreparandoPocao = true;
			} catch (error) {
				warn("Falha ao preparar a poção.", error);
			}
			return resultado;
		});
		// Preparar poção não gasta PM (o sacrifício de PM é só de itens permanentes).
		wrap("CONFIG.Actor.documentClass.prototype.spendMana", async function (wrapped, ...args) {
			if (this._t20cPreparandoPocao) return this;
			return wrapped(...args);
		});
		wrap("CONFIG.Item.documentClass.prototype.roll", async function (wrapped, ...args) {
			try {
				return await wrapped(...args);
			} finally {
				if (this.actor) this.actor._t20cPreparandoPocao = false;
			}
		});
		// Poção de truque ou sem custo: o preço mínimo é o de 1 PM.
		Hooks.on("preCreateItem", (item) => {
			if (item.type === "consumivel" && item.system?.tipo === "potion" && item.parent?._t20cPreparandoPocao && !(Number(item.system.preco) > 0)) item.updateSource({ "system.preco": 30 });
		});
	},
	ready() {
		const modulo = game.modules.get(MODULE_ID);
		modulo.api = { ...(modulo.api ?? {}), abrirFabricacao, baseDaFabricacao };
	}
};
