import { ATRIBUTOS, atributoDaRolagem } from "../criador/regras.mjs";
import { opcoes } from "./config.mjs";

/**
 * Métodos de atributo do criador: os dois do livro básico (JdA p. 17), os seis de Atributos Variados (HdA p. 280–281)
 * e a rolagem que o mestre monta. Tipos: "pontos" (compra), "rolagem" (rola valores e distribui), "fixos" (valores
 * dados, distribui) e "valkaria" (todos em 8, sete d6 para somar).
 */

/** Tabela 1-1 com as extensões do método Nimb: 1–3 vira –3, 18–19 vira 4 e 20 vira 5 (HdA p. 281). */
const nimb = (t) => (t <= 3 ? -3 : t >= 20 ? 5 : t >= 18 ? 4 : atributoDaRolagem(t));
export const CONVERSOES = {
	tabela: { nome: "Tabela 1-1 do livro (7 ou menos = –2 … 18 = 4)", fn: atributoDaRolagem },
	nimb: { nome: "Tabela do Nimb (1–3 = –3, 18–19 = 4, 20 = 5)", fn: nimb },
	direto: { nome: "O resultado já é o atributo (ex.: 1d6-2)", fn: (t) => t }
};
const converter = (m, t) => (CONVERSOES[m.conversao]?.fn ?? atributoDaRolagem)(t);

const fixosDoTexto = (texto) => {
	const valores = String(texto ?? "")
		.split(/[,;\s]+/)
		.filter(Boolean)
		.map(Number);
	return valores.length >= 6 && valores.every(Number.isFinite) ? valores : null;
};

const formulaValida = (f) => {
	try {
		return Boolean(f) && Roll.validate(f);
	} catch {
		return false;
	}
};

/** Todos os métodos, montados com as opções atuais. */
export function todosOsMetodos(o = opcoes().atributos) {
	const p = o.personalizada ?? {};
	const pontos = Math.max(0, Number(o.pontos) || 0);
	const fixos = fixosDoTexto(p.valoresFixos);
	const quantidade = Math.max(6, Math.min(20, Number(p.quantidade) || 6));
	const personalizada = fixos
		? { tipo: "fixos", valores: fixos, descricao: `distribua ${fixos.join(", ")}` }
		: {
				tipo: "rolagem",
				formula: formulaValida(p.formula) ? p.formula : "4d6kh3",
				quantidade,
				manter: Math.max(6, Math.min(quantidade, Number(p.manter) || 6)),
				conversao: CONVERSOES[p.conversao] ? p.conversao : "tabela",
				emOrdem: Boolean(p.emOrdem),
				minimoSoma: p.minimoSoma === "" || p.minimoSoma === null || p.minimoSoma === undefined ? null : Number(p.minimoSoma)
			};
	if (personalizada.tipo === "rolagem") {
		const m = personalizada;
		m.descricao = `${m.formula}, ${m.quantidade} vezes${m.manter < m.quantidade ? `, fica com os ${m.manter} maiores` : ""}${m.emOrdem ? ", na ordem dos atributos" : ""}${m.minimoSoma !== null ? `; se os atributos somarem menos de ${m.minimoSoma}, rola de novo o menor` : ""}`;
	}
	return {
		pontos: { id: "pontos", nome: pontos === 10 ? "Pontos" : `Pontos (${pontos})`, icone: "fa-coins", tipo: "pontos", pontos, fonte: pontos === 10 ? "JdA p. 17" : "HdA p. 281", descricao: `todos começam em 0 e você tem ${pontos} pontos; cada atributo baixado para –1 dá 1 ponto a mais` },
		rolagem: { id: "rolagem", nome: "Rolagem", icone: "fa-dice", tipo: "rolagem", formula: "4d6kh3", quantidade: 6, manter: 6, conversao: "tabela", minimoSoma: 6, fonte: "JdA p. 17", descricao: "4d6 sem o menor dado, seis vezes; se os atributos somarem menos de 6, rola de novo o menor" },
		classica: { id: "classica", nome: "Clássica", icone: "fa-dice-three", tipo: "rolagem", formula: "3d6", quantidade: 6, manter: 6, conversao: "tabela", minimoSoma: null, emOrdem: Boolean(o.classicaEmOrdem), fonte: "HdA p. 280", descricao: `3d6, seis vezes${o.classicaEmOrdem ? ", na ordem dos atributos" : ""}; gera heróis fracos e desiguais` },
		epica: { id: "epica", nome: "Épica", icone: "fa-dragon", tipo: "rolagem", formula: "3d6kh2+6", quantidade: 6, manter: 6, conversao: "tabela", minimoSoma: 6, fonte: "HdA p. 280", descricao: "3d6+6 menos o menor (o 6 conta como um quarto dado: fica 6 + os dois maiores d6), seis vezes" },
		valkaria: { id: "valkaria", nome: "Valkaria", icone: "fa-chess-queen", tipo: "valkaria", fonte: "HdA p. 281", descricao: "todos começam em 8; role 7d6 e some cada dado inteiro no atributo que quiser; converte pela tabela (máximo 4)" },
		khalmyr: { id: "khalmyr", nome: "Khalmyr", icone: "fa-scale-balanced", tipo: "fixos", valores: [3, 3, 2, 1, 0, -1], fonte: "HdA p. 281", descricao: "distribua 3, 3, 2, 1, 0 e –1, sem rolar" },
		nimb: { id: "nimb", nome: "Nimb", icone: "fa-shuffle", tipo: "rolagem", formula: "1d20", quantidade: 7, manter: 6, conversao: "nimb", minimoSoma: null, fonte: "HdA p. 281", descricao: "7d20, descarta o menor; 1–3 vira –3, 18–19 vira 4 e 20 vira 5" },
		personalizada: { id: "personalizada", nome: String(p.nome || "Rolagem da mesa"), icone: "fa-sliders", fonte: "regra da mesa", ...personalizada }
	};
}

/** Métodos que o mestre liberou, na ordem da lista (sempre pelo menos um). */
export function metodosLiberados() {
	const o = opcoes().atributos;
	const todos = todosOsMetodos(o);
	const lista = [o.metodos ?? []].flat().map((k) => todos[k]).filter(Boolean);
	return lista.length ? lista : [todos.pontos];
}

/**
 * Rola os valores de um método do tipo "rolagem": `quantidade` vezes a fórmula, fica com os `manter` maiores (na ordem
 * em que saíram) e, com `minimoSoma`, rola de novo o menor até os atributos somarem isso (JdA p. 17).
 */
export async function rolarMetodo(m) {
	const rolls = [];
	const rolar = async () => {
		const r = await new Roll(m.formula).evaluate();
		rolls.push(r);
		return r.total;
	};
	const totais = [];
	for (let i = 0; i < m.quantidade; i++) totais.push(await rolar());
	const descartados = [];
	while (totais.length > m.manter) {
		const i = totais.indexOf(Math.min(...totais));
		descartados.push(totais.splice(i, 1)[0]);
	}
	if (m.minimoSoma !== null && m.minimoSoma !== undefined && Number.isFinite(m.minimoSoma)) {
		const soma = () => [...totais].sort((a, b) => b - a).slice(0, 6).reduce((s, t) => s + converter(m, t), 0);
		let guarda = 0;
		while (soma() < m.minimoSoma && guarda++ < 50) {
			const i = totais.indexOf(Math.min(...totais));
			totais[i] = await rolar();
		}
	}
	return { metodo: m.id, rolagens: totais, valores: totais.map((t) => converter(m, t)), descartados, rolls };
}

/** Valkaria: sete d6 numa rolagem só. */
export async function rolarValkaria() {
	const r = await new Roll("7d6").evaluate();
	return { metodo: "valkaria", dados: r.dice[0].results.map((x) => x.result), rolls: [r] };
}

/** Atributos do método Valkaria: 8 + os dados aplicados, convertidos pela tabela (no máximo 4). */
export function baseValkaria(valkaria) {
	const soma = Object.fromEntries(ATRIBUTOS.map((k) => [k, 8]));
	for (const [i, k] of Object.entries(valkaria?.destino ?? {})) if (soma[k] !== undefined) soma[k] += Number(valkaria.dados?.[i]) || 0;
	return { soma, base: Object.fromEntries(ATRIBUTOS.map((k) => [k, Math.min(4, atributoDaRolagem(soma[k]))])) };
}

/** Texto da rolagem para o chat. */
export function textoDaRolagem(m, r) {
	const sinal = (v) => (v > 0 ? `+${v}` : `${v}`);
	if (m.tipo === "valkaria") return `Atributos (Valkaria, 7d6): ${r.dados.join(", ")}`;
	return `Atributos (${m.nome}: ${m.formula}${m.manter < m.quantidade ? `, descartou ${r.descartados.join(", ")}` : ""}): ${r.rolagens.join(", ")} → ${r.valores.map(sinal).join(", ")}`;
}
