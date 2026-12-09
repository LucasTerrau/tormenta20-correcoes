import { MODULE_ID } from "../constants.mjs";
import { alternativas } from "../fixes/atributos-dinamicos.mjs";
import { dadosDa, faltando } from "../fixes/subir-nivel.mjs";
import { Assistente } from "./assistente.mjs";
import { aplicarBonusDasConcessoes, erroDasConcessoes, escolhasDasConcessoes, fontesDeConcessao, renderConcessoes } from "./concessoes.mjs";
import { conteudo, dados, dadosDoItem } from "./fontes.mjs";
import { atributosDoGolem, erroDoGolem, itensDoGolem, nomesDoGolem, renderGolem, resumoDoGolem } from "./golem.mjs";
import { anotarParceiro, aplicarOpcao, busca, cartao, ehAumentoDeAtributo, termo, erroDasEscolhas, escolhasDoNivel, expandirPericias, fixaComoEscolha, listaDeEscolhas, nomeEscola, nomePericia, oficios, periciaPorNome, poderesGerais, seloPrerequisito, situacao } from "./pecas.mjs";
import { ATRIBUTOS, NOME_ATRIBUTO, SIGLA, custo, escapar, normalizar, pontosGastos, xpDoNivel } from "./regras.mjs";
import { baseValkaria, metodosLiberados, rolarMetodo, rolarValkaria, textoDaRolagem } from "../opcionais/atributos.mjs";
import { opcional, opcoes } from "../opcionais/config.mjs";
import { daEpoca, podeSerDevoto } from "../opcionais/devocao.mjs";
import { COMPLICACOES_EXTRAS, COMPORTAMENTAIS, classeDaComplicacao, ehComplicacao } from "../opcionais/complicacoes.mjs";
import { COMPLICACOES_DE_IDADE, FAIXAS, complicacoesPedidas, efeitoDaIdade, faixa, idadeDaRaca, itemDeComplicacao } from "../opcionais/idades.mjs";

/**
 * Assistente de criação de personagem (JdA p. 16–17, 85 e 140): atributos (pontos ou rolagem), raça, classe,
 * origem, divindade, perícias, magias, equipamento e toques finais. Aplica tudo de uma vez na ficha.
 */
const ITENS_DO_LIVRO = "Compendium.tormenta20-correcoes.itens-do-livro.Item.";
const sinal = (v) => (v > 0 ? `+${v}` : `${v}`);
const lista = (v) => [v ?? []].flat();

/** Quanto a raça aumenta o atributo: o modificador fixo (positivo), 0.5 se só dá para escolher, 0 se não aumenta. */
function aumentoDaRaca(raca, k) {
	const fixo = Number(raca.system?.atributos?.[k]) || 0;
	if (fixo > 0) return fixo;
	return temEscolhaDeAtributo(raca) && [...(raca.system.atributosDinamicos.value ?? [])].includes(k) ? 0.5 : 0;
}

/** Raça com atributos à escolha (Humano, Lefou…); o texto padrão aparece até nas que não têm. */
export function temEscolhaDeAtributo(raca) {
	const din = raca?.system?.atributosDinamicos;
	return Boolean(din?.description) && [...(din?.value ?? [])].length > 0;
}

function racaComoDocumento(raca) {
	const din = raca?.system?.atributosDinamicos ?? {};
	return { system: { atributos: raca?.system?.atributos ?? {}, atributosDinamicos: { value: new Set(din.value ?? []), description: din.description ?? "" } } };
}

export class CriacaoDePersonagem extends Assistente {
	static DEFAULT_OPTIONS = { window: { title: "Criar personagem", icon: "fa-solid fa-user-plus" } };

	static DEPENDENTES = {
		raca: ["escolhaRacial", "golem"],
		classe: ["fixas", "periciasClasse", "periciasInt", "treina", "escolhas", "linhagem", "magias", "escolas", "arma", "armadura", "escudo", "divindade", "poderConcedido", "origemTroca"],
		origem: ["origemPoderes", "origemItens", "beneficios", "oficioOrigem", "origemTroca", "periciasInt"],
		divindade: ["poderConcedido"],
		// O caminho do arcanista (e outras escolhas do 1º nível) muda quantas e quais magias.
		escolhas: ["magias", "escolas"],
		metodo: ["periciasInt"],
		idade: ["jaViCoisas", "poderIdade", "complicacoesIdade"],
		jaViCoisas: ["poderIdade", "complicacoesIdade"]
	};

	get title() {
		return `Criar personagem: ${this.actor.name}`;
	}

	get rotuloConcluir() {
		return "Criar personagem";
	}

	async _prepareContext(options) {
		this.c ??= await conteudo();
		this.d ??= await dados();
		this.estado.base ??= Object.fromEntries(ATRIBUTOS.map((k) => [k, 0]));
		// Rolagem já feita nesta ficha (o assistente foi fechado e aberto de novo): volta a mesma.
		const ultima = this.actor.getFlag(MODULE_ID, "atributosRolados")?.ultima;
		if (ultima && !this.estado.rolagem && !this.estado.valkaria && !this._restaurou) {
			this._restaurou = true;
			if (ultima.metodo === "valkaria") this.estado.valkaria = { dados: ultima.dados, destino: {} };
			else this.estado.rolagem = { metodo: ultima.metodo, rolagens: ultima.rolagens, valores: ultima.valores, descartados: ultima.descartados };
			if (metodosLiberados().some((m) => m.id === ultima.metodo)) this.estado.metodo ??= ultima.metodo;
		}
		this.estado.metodo ??= metodosLiberados()[0].id;
		this.estado.nome ??= this.actor.name;
		return super._prepareContext(options);
	}

	/* ---------------------------------------- derivados */

	get raca() {
		return this.c.racas.find((r) => r.uuid === this.estado.raca);
	}

	get classe() {
		return this.d?.CLASSES?.[this.estado.classe];
	}

	get origem() {
		return this.semOrigem ? null : this.d?.ORIGENS?.[this.estado.origem];
	}

	/** Golem (Propósito de Criação) e crianças (Idades Variadas) não têm origem. */
	get semOrigem() {
		return this.idade?.id === "crianca" || this.poderesDaRaca().some((p) => normalizar(p?.name) === "proposito de criacao");
	}

	/** Faixa etária (Idades Variadas); sem a regra, null. */
	get idade() {
		return opcional("idades") ? faixa(this.estado.idade) : null;
	}

	/** Benefícios da origem comum (Origem em Construção, adolescente: um só). */
	get maxBeneficios() {
		return this.idade?.id === "adolescente" ? 1 : 2;
	}

	poderesDaRaca() {
		return (this.raca?.system?.grants ?? []).flatMap((g) => (g.choices ?? []).map((c) => this.c.itens.find((i) => i.uuid === c.uuid))).filter(Boolean);
	}

	/** Poderes que o personagem recebe na criação e que dão outra escolha (Versátil, Estandarte Vivo…). */
	get fontes() {
		const e = this.estado;
		const cls = this.classe;
		const uuids = [];
		const o = this.origem;
		if (o && o.tipo !== "basica") {
			uuids.push(o.unico?.uuid);
			(o.poderes ?? []).forEach((p, i) => uuids.push((p.escolha ? p.escolha[Number(e.origemPoderes?.[i]) || 0] : p)?.uuid));
		}
		for (const b of this.beneficios()) if (b.startsWith("u:")) uuids.push(b.slice(2));
		(cls?.niveis?.["1"] ?? []).forEach((h, i) => uuids.push(h.uuid, h.escolha?.[Number(e.escolhas?.[`n1_${i}`])]?.uuid));
		if (this.caminho === "feiticeiro") uuids.push(cls?.linhagens?.[Number(e.linhagem)]?.basica?.uuid);
		uuids.push(...lista(e.poderConcedido));
		if (opcional("complicacoes") && e.complicacao) uuids.push(...lista(e.poderComplicacao));
		if (this.idade?.id === "adulto" && e.jaViCoisas) uuids.push(...lista(e.poderIdade));
		const itens = [...this.poderesDaRaca(), ...uuids.filter(Boolean).map((u) => this.c.itens.find((i) => i.uuid === u))];
		return fontesDeConcessao(this, itens.filter(Boolean));
	}

	get divindade() {
		return this.d?.DIVINDADES?.[this.estado.divindade];
	}

	/** Método de atributos escolhido (se o mestre tirou o que estava escolhido, vale o primeiro liberado). */
	get metodo() {
		const lista = metodosLiberados();
		return lista.find((m) => m.id === this.estado.metodo) ?? lista[0];
	}

	/** Valores do método atual: os rolados com ele ou os fixos (Khalmyr). */
	get rolagemAtual() {
		const m = this.metodo;
		if (m.tipo === "fixos") return { metodo: m.id, rolagens: null, valores: m.valores };
		const r = this.estado.rolagem;
		return r?.metodo === m.id || (!r?.metodo && m.id === "rolagem" && r) ? r : null;
	}

	get base() {
		const m = this.metodo;
		if (m.tipo === "pontos") return this.estado.base;
		if (m.tipo === "valkaria") return baseValkaria(this.estado.valkaria).base;
		const valores = this.rolagemAtual?.valores ?? [];
		if (m.emOrdem) return Object.fromEntries(ATRIBUTOS.map((k, i) => [k, valores[i] ?? 0]));
		// Sem valor escolhido ("" vira 0 no Number) o atributo fica 0, não o primeiro valor da lista.
		return Object.fromEntries(ATRIBUTOS.map((k) => {
			const i = this.estado.atribRolagem?.[k];
			return [k, i === undefined || i === null || i === "" ? 0 : (valores[Number(i)] ?? 0)];
		}));
	}

	/** Modificadores raciais finais (fixos + escolhidos). */
	get racial() {
		const fixos = this.raca?.system?.atributos ?? {};
		const aberta = game.settings.get("tormenta20", "openRaces");
		return Object.fromEntries(ATRIBUTOS.map((k) => [k, (aberta ? 0 : Number(fixos[k]) || 0) + (Number(this.estado.escolhaRacial?.[k]) || 0)]));
	}

	/** Modificadores da raça com os do chassi e do tamanho do golem desperto (esses vêm dos itens, não da raça). */
	get racialComGolem() {
		const racial = this.racial;
		const golem = atributosDoGolem(this);
		return Object.fromEntries(ATRIBUTOS.map((k) => [k, racial[k] + golem[k]]));
	}

	get atributos() {
		const racial = this.racialComGolem;
		const idade = this.idade?.atributos ?? {};
		return Object.fromEntries(ATRIBUTOS.map((k) => [k, (Number(this.base[k]) || 0) + racial[k] + (Number(idade[k]) || 0)]));
	}

	/** Perícias treinadas, cada uma com a origem do treino. */
	get treinadas() {
		const mapa = new Map();
		const adicionar = (k, de) => k && !mapa.has(k) && mapa.set(k, de);
		const cls = this.classe;
		const P = this.d?.PERICIAS;
		(cls?.pericias?.fixas ?? []).forEach((f, i) => {
			const x = fixaComoEscolha(f, P);
			adicionar(Array.isArray(x) ? this.estado.fixas?.[i] : x, "classe");
		});
		this.periciasLivres().forEach((k) => adicionar(k, "classe"));
		// Habilidades do 1º nível que treinam perícias (Vassalo: Jovem Pajem).
		(cls?.niveis?.["1"] ?? []).forEach((h, i) => (h.treina ?? []).forEach((t, j) => adicionar(Array.isArray(t) ? this.estado.treina?.[`n1_${i}_${j}`] : t, "classe")));
		const o = this.origem;
		if (o && o.tipo !== "basica") this.periciasDaOrigem().forEach((x) => adicionar(x.pericia, "origem"));
		else
			this.beneficios()
				.filter((b) => b.startsWith("p:"))
				.forEach((b) => adicionar(b.slice(2), "origem"));
		// Perícias de poderes da raça e afins (Versátil, Memória Póstuma…).
		for (const { pericia, fonte } of escolhasDasConcessoes(this, this.fontes).pericias) adicionar(pericia, fonte);
		lista(this.estado.periciasInt).forEach((k) => adicionar(k, "Inteligência"));
		return mapa;
	}

	/** Perícias obrigatórias da classe já definidas (fixas e alternativas escolhidas) e se falta alguma alternativa. */
	obrigatoriasDaClasse() {
		const c = this.classe;
		const P = this.d?.PERICIAS;
		const definidas = new Set();
		let falta = false;
		(c?.pericias?.fixas ?? []).forEach((f, i) => {
			const x = fixaComoEscolha(f, P);
			const k = Array.isArray(x) ? this.estado.fixas?.[i] : x;
			if (k) definidas.add(k);
			else falta = true;
		});
		return { definidas, falta };
	}

	/**
	 * Perícias livres da classe: só as da lista da classe atual (trocar de classe não leva as antigas) e sem as que já
	 * são obrigatórias (trocar a alternativa não deixa repetida).
	 */
	periciasLivres() {
		const { definidas } = this.obrigatoriasDaClasse();
		const opcoes = new Set(expandirPericias(this.classe?.pericias?.opcoes, this.d?.PERICIAS));
		return lista(this.estado.periciasClasse).filter((k) => opcoes.has(k) && !definidas.has(k)).slice(0, this.escolhaDaClasse);
	}

	/** Perícias à escolha da classe (Inculto, complicação: duas a menos, sem mexer nas obrigatórias). */
	get escolhaDaClasse() {
		const n = Number(this.classe?.pericias?.escolha) || 0;
		const inculto = opcional("complicacoes") && normalizar(this.nomeDe(this.estado.complicacao)) === "inculto";
		// Origem em Construção com origem de benefício único: uma perícia a menos pela classe.
		const construcao = this.idade?.id === "adolescente" && this.d?.ORIGENS?.[this.estado.origem] && (this.d.ORIGENS[this.estado.origem].tipo ?? "basica") !== "basica";
		return Math.max(0, n - (inculto ? 2 : 0) - (construcao ? 1 : 0));
	}

	/** Perícias que a classe treina (obrigatórias, livres e as do 1º nível). */
	treinadasPelaClasse() {
		const set = new Set([...this.obrigatoriasDaClasse().definidas, ...this.periciasLivres()]);
		(this.classe?.niveis?.["1"] ?? []).forEach((h, i) => (h.treina ?? []).forEach((t, j) => {
			const k = Array.isArray(t) ? this.estado.treina?.[`n1_${i}_${j}`] : t;
			if (k) set.add(k);
		}));
		return set;
	}

	/** Lista de perícias da classe (obrigatórias e opções), para trocar a perícia repetida de uma origem especial. */
	listaDaClasse() {
		const P = this.d?.PERICIAS;
		const fixas = (this.classe?.pericias?.fixas ?? []).flatMap((f) => [f].flat());
		return [...new Set(expandirPericias([...fixas, ...(this.classe?.pericias?.opcoes ?? [])], P))];
	}

	/**
	 * Perícias da origem especial ou regional. "Se o benefício incluir treinamento em uma perícia na qual você já é
	 * treinado, você pode ser treinado em outra perícia de classe" (HdA p. 46): a repetida pede uma troca.
	 * @returns {{original, pericia, repetida}[]}  pericia = a que vale (a troca, se escolhida)
	 */
	periciasDaOrigem() {
		const o = this.origem;
		if (!o || (o.tipo ?? "basica") === "basica") return [];
		const daClasse = this.treinadasPelaClasse();
		return (o.pericias ?? [])
			.map((k) => (k === "ofic" ? this.estado.oficioOrigem : k))
			.filter(Boolean)
			.map((k) => {
				if (!daClasse.has(k)) return { original: k, pericia: k, repetida: false };
				const troca = this.estado.origemTroca?.[k];
				return { original: k, pericia: troca && !daClasse.has(troca) ? troca : null, repetida: true };
			});
	}

	/** Benefícios marcados que pertencem à origem atual (trocar de origem não leva os antigos). */
	beneficios() {
		const o = this.origem;
		if (!o || (o.tipo ?? "basica") !== "basica") return [];
		const daClasse = this.treinadasPelaClasse();
		const validos = new Set([
			...expandirPericias(o.pericias, this.d?.PERICIAS)
				.filter((k) => !daClasse.has(k))
				.map((k) => `p:${k}`),
			...[...(o.poderes ?? []), o.unico].filter((p) => p?.uuid).map((p) => `u:${p.uuid}`)
		]);
		return lista(this.estado.beneficios).filter((b) => validos.has(b)).slice(0, this.maxBeneficios);
	}

	/** Caminho do Arcanista escolhido ("bruxo", "feiticeiro", "mago") ou null. */
	get caminho() {
		const i = (this.classe?.niveis?.["1"] ?? []).findIndex((h) => h.novo === "t20cCamArcanista");
		if (i < 0) return null;
		const op = this.classe.niveis["1"][i].escolha?.[Number(this.estado.escolhas?.[`n1_${i}`])];
		return op ? normalizar(op.nome) : null;
	}

	/** Magias iniciais (o Mago começa com uma a mais). */
	get magiasIniciais() {
		const m = this.classe?.magias;
		if (!m) return 0;
		return Number(m.caminhos?.[this.caminho]?.iniciais) || Number(m.iniciais) || 0;
	}

	nomeDe(uuid) {
		return this.c.itens.find((i) => i.uuid === uuid)?.name ?? fromUuidSync(uuid)?.name ?? "";
	}

	contexto() {
		const nomes = new Set();
		for (const g of this.raca?.system?.grants ?? []) for (const ch of g.choices ?? []) nomes.add(normalizar(this.nomeDe(ch.uuid)));
		for (const nome of nomesDoGolem(this)) nomes.add(normalizar(nome));
		for (const h of this.classe?.niveis?.["1"] ?? []) if (h.nome) nomes.add(normalizar(h.nome));
		for (const b of this.beneficios()) if (b.startsWith("u:")) nomes.add(normalizar(this.nomeDe(b.slice(2))));
		for (const uuid of lista(this.estado.poderConcedido)) nomes.add(normalizar(this.nomeDe(uuid)));
		for (const uuid of escolhasDasConcessoes(this, this.fontes).poderes) nomes.add(normalizar(this.nomeDe(uuid)));
		if (opcional("complicacoes") && this.estado.complicacao) for (const uuid of lista(this.estado.poderComplicacao)) nomes.add(normalizar(this.nomeDe(uuid)));
		if (this.idade?.id === "adulto" && this.estado.jaViCoisas) for (const uuid of lista(this.estado.poderIdade)) nomes.add(normalizar(this.nomeDe(uuid)));
		if (this.classe?.magias) nomes.add("magias");
		return {
			atributos: this.atributos,
			nivel: 1,
			niveis: this.estado.classe ? { [this.estado.classe]: 1 } : {},
			pericias: new Set(this.treinadas.keys()),
			periciaPorNome: (n) => periciaPorNome(n, this.d?.PERICIAS),
			nomes,
			nomesConhecidos: new Set(this.c.poderes.map((p) => normalizar(p.name)))
		};
	}

	/* ---------------------------------------- passos */

	get passos() {
		return [PASSO_ATRIBUTOS, PASSO_RACA, PASSO_IDADE, PASSO_CLASSE, PASSO_ORIGEM, PASSO_COMPLICACAO, PASSO_DIVINDADE, PASSO_CONCESSOES, PASSO_PERICIAS, PASSO_MAGIAS, PASSO_EQUIPAMENTO, PASSO_FINAL];
	}

	/* ---------------------------------------- aplicar */

	async aplicar() {
		const actor = this.actor;
		const e = this.estado;
		const cls = this.classe;
		if (actor.items.some((i) => i.type === "classe")) throw new Error(`${actor.name} já tem classe; o assistente de criação é para fichas novas.`);
		// Antes de gravar qualquer coisa: a classe precisa existir nos compêndios.
		const classe = await dadosDoItem(cls?.uuid, { system: { niveis: 1, inicial: true } });
		if (!classe) throw new Error(`a classe ${cls?.nome ?? ""} não está nos compêndios (falta o módulo Suplementos de Arton?).`);
		const dinheiroDaOrigem = (this.origem?.itens ?? []).reduce((s, it) => s + (Number(it.dinheiro) || 0), 0);
		const divindade = this.divindade?.nome ?? (e.divindade === "panteao" ? "Panteão" : e.divindade === "bem" ? "O bem" : "");
		const update = { name: e.nome || actor.name, "system.detalhes.origem": this.origem?.nome ?? "", "system.detalhes.divindade": divindade, "system.dinheiro.tp": (Number(e.dinheiro) || 0) + dinheiroDaOrigem };
		for (const k of ATRIBUTOS) update[`system.atributos.${k}.base`] = Number(this.base[k]) || 0;
		for (const k of this.treinadas.keys()) update[`system.pericias.${k}.treinado`] = true;
		await actor.update(update);

		// Raça: os modificadores escolhidos vão prontos para a correção de atributos dinâmicos.
		const raca = await dadosDoItem(e.raca);
		if (raca) await actor.createEmbeddedDocuments("Item", [raca], { t20cRacial: this.racial });
		// Golem desperto (Ameaças de Arton p. 134): material do chassi, fonte de energia e tamanho. Antes da classe, para o
		// tamanho já valer na montaria do Caminho do Cavaleiro.
		const golem = await itensDoGolem(this);
		if (golem.length) await actor.createEmbeddedDocuments("Item", golem, { t20cAssistente: true });

		// Idade (regra opcional): o efeito da faixa na ficha e a faixa anotada (o subir de nível barra Aumento físico).
		const idade = this.idade;
		const anos = Number(e.idadeAnos) || null;
		if (idade) {
			await actor.update({ [`flags.${MODULE_ID}.idade`]: idade.id, [`flags.${MODULE_ID}.idadeAnos`]: anos });
			if (idade.id !== "jovem") await actor.createEmbeddedDocuments("ActiveEffect", [efeitoDaIdade(idade, anos)]);
		}

		// Complicações que tiram uma habilidade da classe (Trabalhador Ocupado: Protótipo; Filantropo: Espólio). Ficam
		// anotadas para o subir de nível não oferecer de volta.
		const complicacao = complicacaoEscolhida(this);
		const semHabilidades = new Set({ "trabalhador ocupado": ["Protótipo"], filantropo: ["Espólio"] }[normalizar(complicacao?.nome)] ?? []);
		if (semHabilidades.size) await actor.setFlag(MODULE_ID, "semHabilidades", [...semHabilidades]);

		// Classe e habilidades do 1º nível.
		const [criada] = await actor.createEmbeddedDocuments("Item", [classe], { t20cAssistente: true });
		const itens = [];
		const nomes = new Set([...actor.items.map((i) => i.name), ...semHabilidades]);
		const adicionar = async (uuid, extra = {}) => {
			const dadosItem = await dadosDoItem(uuid, extra);
			if (!dadosItem || nomes.has(dadosItem.name)) return null;
			nomes.add(dadosItem.name);
			itens.push(dadosItem);
			return dadosItem;
		};
		for (const [i, h] of (cls.niveis?.["1"] ?? []).entries()) {
			if (h.uuid && !h.poder && !h.melhora) await adicionar(h.uuid);
			// Escolha dentro do nível (Escola de Duelo…): cria a opção escolhida.
			const op = h.escolha?.[Number(e.escolhas?.[`n1_${i}`])];
			if (op?.uuid) await adicionar(op.uuid);
		}
		for (const h of criada ? faltando(actor, criada) : []) {
			if (nomes.has(h.nome)) continue;
			const dadosItem = await dadosDa(h);
			if (dadosItem) {
				nomes.add(dadosItem.name);
				itens.push(dadosItem);
			}
		}
		// Itens de escolha do módulo (Caminho do Arcanista): liga o efeito da opção escolhida.
		for (const [i, h] of (cls.niveis?.["1"] ?? []).entries()) {
			const op = h.novo && h.escolha?.[Number(e.escolhas?.[`n1_${i}`])];
			const item = op && itens.find((x) => x.flags?.[MODULE_ID]?.itemDoLivro === h.novo);
			if (item) aplicarOpcao(item, op.nome, actor.system.tracos?.tamanho);
		}
		// O Feiticeiro ganha a herança básica da linhagem.
		const linhagem = cls.linhagens?.[Number(e.linhagem)];
		if (this.caminho === "feiticeiro" && linhagem?.basica?.uuid) await adicionar(linhagem.basica.uuid);
		// Origem: benefícios escolhidos (comum) ou o poder único e os poderes fixos ou à escolha (Heróis e Atlas), e os itens.
		const origem = this.origem;
		if (origem && origem.tipo !== "basica") {
			if (origem.unico?.uuid) await adicionar(origem.unico.uuid);
			for (const [i, poder] of (origem.poderes ?? []).entries()) {
				const escolhido = poder.escolha ? poder.escolha[Number(e.origemPoderes?.[i]) || 0] : poder;
				if (escolhido?.uuid) await adicionar(escolhido.uuid);
			}
		}
		for (const b of this.beneficios()) if (b.startsWith("u:")) await adicionar(b.slice(2));
		for (const [i, item] of (origem?.itens ?? []).entries()) {
			const escolhido = item.escolha ? item.escolha[Number(e.origemItens?.[i]) || 0] : item;
			if (escolhido?.dinheiro) continue;
			const uuid = escolhido?.uuid ?? this.c.porNome.get(normalizar(escolhido?.nome))?.uuid;
			const criado = uuid ? await adicionar(uuid, escolhido.qtd ? { system: { qtd: escolhido.qtd } } : {}) : null;
			// Animais comprados são parceiros iniciantes (JdA p. 162).
			if (criado && escolhido.animal) anotarParceiro(criado, `${escolhido.nome}, da origem ${origem.nome}: parceiro iniciante.`);
		}
		// Divindade (clérigo, druida, paladino e frade recebem dois poderes concedidos).
		for (const uuid of lista(e.poderConcedido)) await adicionar(uuid);
		// Devoto do Panteão ou do bem não tem poder concedido: recebe Devoção Ampla (+2 PM por patamar, Deuses de Arton).
		if (["panteao", "bem"].includes(e.divindade)) {
			const ampla = this.c.porNome.get(normalizar("Devoção Ampla"));
			if (ampla?.uuid) await adicionar(ampla.uuid);
		}
		// Poderes que outros poderes dão (Versátil, Estandarte Vivo…); as perícias já entraram com as treinadas.
		const concessoes = escolhasDasConcessoes(this, this.fontes);
		for (const uuid of concessoes.poderes) {
			// Aumento de Atributo pela Futura Lenda: conta para o patamar iniciante (um por patamar para o mesmo atributo).
			const dadosItem = await adicionar(uuid);
			if (dadosItem && ehAumentoDeAtributo({ name: dadosItem.name, system: dadosItem.system })) foundry.utils.setProperty(dadosItem, `flags.${MODULE_ID}.aumentoNoNivel`, 1);
		}
		// Complicação (regra opcional) e o poder geral extra que ela dá, marcado com a classe para a regra da metade dos níveis.
		if (complicacao) {
			let dadosComp = complicacao.uuid ? await adicionar(complicacao.uuid) : null;
			if (complicacao.extra) {
				// Emotivo e Paladar Infantil não estão no compêndio: nascem de uma complicação de modelo.
				const modelo = this.c.poderes.find((i) => ehComplicacao(i) && !classeDaComplicacao(i) && normalizar(i.name) === "distraido") ?? this.c.poderes.find((i) => ehComplicacao(i));
				dadosComp = modelo ? await dadosDoItem(modelo.uuid) : null;
				if (dadosComp) {
					Object.assign(dadosComp, { name: complicacao.extra.nome, effects: [] });
					foundry.utils.setProperty(dadosComp, "system.description.value", complicacao.extra.descricao);
					foundry.utils.setProperty(dadosComp, "system.subtipo", "");
					delete dadosComp._stats;
					nomes.add(dadosComp.name);
					itens.push(dadosComp);
				}
			}
			if (dadosComp) foundry.utils.setProperty(dadosComp, `flags.${MODULE_ID}.complicacao`, { classe: complicacao.classe ? normalizar(cls.nome) : null });
			for (const uuid of lista(e.poderComplicacao)) {
				const dadosPoder = await adicionar(uuid);
				if (dadosPoder) foundry.utils.setProperty(dadosPoder, `flags.${MODULE_ID}.daComplicacao`, { complicacao: complicacao.nome, classe: complicacao.classe ? normalizar(cls.nome) : null, nomeClasse: complicacao.classe ? cls.nome : null });
			}
		}
		// Complicações de idade (nascem de uma complicação de modelo, com os efeitos fixos) e o poder de Já Vi Coisas.
		if (idade) {
			const modelo = this.c.poderes.find((i) => ehComplicacao(i) && !classeDaComplicacao(i) && normalizar(i.name) === "distraido") ?? this.c.poderes.find((i) => ehComplicacao(i));
			const dadosModelo = modelo ? await dadosDoItem(modelo.uuid) : null;
			for (const id of complicacoesDeIdade(this)) {
				const c = COMPLICACOES_DE_IDADE.find((x) => x.id === id);
				if (!c || !dadosModelo || nomes.has(c.nome)) continue;
				const dadosComp = itemDeComplicacao(c, dadosModelo);
				nomes.add(dadosComp.name);
				itens.push(dadosComp);
			}
			if (idade.id === "adulto" && e.jaViCoisas) for (const uuid of lista(e.poderIdade)) await adicionar(uuid);
		}
		// Magias.
		for (const uuid of lista(e.magias)) await adicionar(uuid);
		// Equipamento inicial (JdA p. 140) e o ataque desarmado, que todo personagem tem (a Briga e o Estilo Desarmado
		// aumentam o dado dele pela correção de armas).
		for (const nome of ["ataque desarmado", "mochila", "saco de dormir", "traje de viajante"]) {
			const uuid = this.c.porNome.get(nome)?.uuid;
			if (uuid) await adicionar(uuid);
		}
		for (const uuid of [e.arma, e.marcial, e.armadura]) if (uuid) await adicionar(uuid);
		if (e.escudo) await adicionar(this.c.porNome.get("escudo leve")?.uuid);
		if (itens.length) await actor.createEmbeddedDocuments("Item", itens, { t20cAssistente: true });
		await aplicarBonusDasConcessoes(actor, concessoes.bonus, this.d?.PERICIAS);
		// Armadura e escudo vestidos; PV e PM cheios.
		// Uma armadura só (a escolhida; senão a de maior Defesa) e um escudo: a da origem (Gibão de peles) e a escolhida
		// eram vestidas juntas.
		const armaduras = actor.items.filter((i) => i.type === "equipamento" && ["leve", "pesada"].includes(i.system?.tipo));
		const armadura = armaduras.find((i) => i._stats?.compendiumSource === e.armadura) ?? [...armaduras].sort((a, b) => (Number(b.system?.armadura?.value) || 0) - (Number(a.system?.armadura?.value) || 0))[0];
		const escudo = actor.items.find((i) => i.type === "equipamento" && i.system?.tipo === "escudo");
		const vestir = [armadura, escudo].filter(Boolean).map((i) => ({ _id: i.id, "system.equipado": true }));
		if (vestir.length) await actor.updateEmbeddedDocuments("Item", vestir);
		await actor.update({ "system.attributes.pv.value": Number(actor.system.attributes.pv.max) || 0, "system.attributes.pm.value": Number(actor.system.attributes.pm.max) || 0 });
		// Escolhas permanentes que o subir de nível precisa saber.
		await actor.update({ [`flags.${MODULE_ID}.criadoPeloAssistente`]: true, [`flags.${MODULE_ID}.caminho`]: this.caminho ?? null, [`flags.${MODULE_ID}.escolasDeMagia`]: lista(e.escolas) });
		// Maduro, velho e ancião começam com níveis extras: a XP fica no ponto e o subir de nível faz o resto.
		if (idade?.niveis_extras) {
			const alvo = 1 + idade.niveis_extras;
			await actor.update({ "system.attributes.nivel.xp.value": xpDoNivel(alvo) });
			await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), whisper: [game.user.id, ...game.users.filter((u) => u.isGM).map((u) => u.id)], content: `<p><strong>${actor.name}</strong> (${idade.nome.toLowerCase()}) começa no ${alvo}º nível: a XP já está no ponto. Use o assistente de subir de nível ${idade.niveis_extras} vez${idade.niveis_extras > 1 ? "es" : ""}.</p>` });
		}
		ui.notifications.info(`${actor.name} está pronto para a aventura.`);
		actor.sheet?.render(true);
	}
}

/* -------------------------------------------- 1. atributos */

/** Rolagens feitas nesta ficha (o limite de rolar de novo vale mesmo fechando e abrindo o assistente). */
const rolados = (app) => app.actor.getFlag(MODULE_ID, "atributosRolados") ?? { vezes: 0 };

/** Quantas rolagens ainda pode fazer (Infinity = sem limite; o mestre sempre pode). */
function rolagensRestantes(app) {
	const limite = Number(opcoes().atributos.rerrolagens);
	if (game.user.isGM || !Number.isFinite(limite) || limite < 0) return Infinity;
	return Math.max(0, limite + 1 - (Number(rolados(app).vezes) || 0));
}

function botaoDeRolar(app, rotulo, principal) {
	const restam = rolagensRestantes(app);
	const aviso = restam === Infinity ? "" : ` <small class="t20c-mudo">(${restam ? `${restam} rolage${restam > 1 ? "ns" : "m"} restante${restam > 1 ? "s" : ""}` : "o mestre não liberou mais rolagens"})</small>`;
	return principal
		? `<p><button type="button" data-acao="rolar" class="t20c-principal" ${restam ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${rotulo}</button>${aviso}</p>`
		: `<button type="button" class="t20c-mini" data-acao="rolar" title="Rolar de novo" ${restam ? "" : "disabled"}><i class="fa-solid fa-rotate"></i></button>${aviso}`;
}

const PASSO_ATRIBUTOS = {
	id: "atributos",
	titulo: "Atributos",
	get dica() {
		return metodosLiberados().length > 1 ? "Escolha como gerar os atributos. A regra do método escolhido aparece embaixo dos botões." : "Defina os atributos do personagem.";
	},
	render(app) {
		const e = app.estado;
		const racial = app.racialComGolem;
		const m = app.metodo;
		const metodos = metodosLiberados();
		const alternador = metodos.length > 1
			? `<div class="t20c-alternador">${metodos.map((x) => `<button type="button" data-campo="metodo" data-valor="${x.id}" class="${m.id === x.id ? "ativo" : ""}" data-tooltip="${escapar(x.descricao)}"><i class="fa-solid ${x.icone}"></i> ${escapar(x.nome)}</button>`).join("")}</div><p class="t20c-metodo t20c-mudo">${escapar(m.descricao)} (${escapar(m.fonte)})</p>`
			: `<p><strong>${escapar(m.nome)}</strong> <span class="t20c-mudo">${escapar(m.descricao)} (${escapar(m.fonte)})</span></p>`;
		const colRaca = (k) => `<td class="t20c-mudo">${racial[k] ? `${sinal(racial[k])} raça` : "—"}</td><td class="t20c-total">${sinal(app.atributos[k])}</td>`;
		if (m.tipo === "pontos") {
			const gastos = pontosGastos(e.base);
			const linhas = ATRIBUTOS.map((k) => {
				const v = Number(e.base[k]) || 0;
				const caro = v < 4 && custo(v + 1) - custo(v) > m.pontos - gastos;
				return `<tr><th>${NOME_ATRIBUTO[k]}</th>
					<td><button type="button" class="t20c-mini" data-acao="menos" data-atr="${k}" ${v <= -1 ? "disabled" : ""}>−</button>
					<span class="t20c-valor">${sinal(v)}</span>
					<button type="button" class="t20c-mini" data-acao="mais" data-atr="${k}" ${v >= 4 || caro ? "disabled" : ""}>+</button></td>
					<td class="t20c-mudo">${custo(v)} pt</td>${colRaca(k)}</tr>`;
			}).join("");
			return `${alternador}<p class="t20c-pontos ${gastos > m.pontos ? "nao" : ""}"><strong>${m.pontos - gastos}/${m.pontos}</strong> pontos restantes</p>
				<table class="t20c-atributos"><thead><tr><th></th><th>Valor</th><th>Custo</th><th>Raça</th><th>Total</th></tr></thead><tbody>${linhas}</tbody></table>`;
		}
		if (m.tipo === "valkaria") {
			const v = e.valkaria;
			if (!v?.dados) return `${alternador}${botaoDeRolar(app, "Rolar 7d6", true)}`;
			const { soma } = baseValkaria(v);
			const dados = v.dados
				.map((d, i) => `<label class="t20c-num"><span class="t20c-chip">${d}</span><select data-campo="valkaria.destino.${i}"><option value="">—</option>${ATRIBUTOS.map((k) => `<option value="${k}" ${v.destino?.[i] === k ? "selected" : ""}>${SIGLA[k]}</option>`).join("")}</select></label>`)
				.join("");
			const linhas = ATRIBUTOS.map((k) => `<tr><th>${NOME_ATRIBUTO[k]}</th><td>${soma[k]}</td><td>${sinal(app.base[k])}</td>${colRaca(k)}</tr>`).join("");
			return `${alternador}<p>Dados: ${botaoDeRolar(app)}</p><div class="t20c-linha">${dados}</div>
				<table class="t20c-atributos"><thead><tr><th></th><th>Soma</th><th>Valor</th><th>Raça</th><th>Total</th></tr></thead><tbody>${linhas}</tbody></table>`;
		}
		const r = app.rolagemAtual;
		if (!r) return `${alternador}${botaoDeRolar(app, `Rolar atributos (${m.nome})`, true)}`;
		const opcoesDeValor = r.valores.map((v, i) => [i, r.rolagens ? `${sinal(v)} (rolou ${r.rolagens[i]})` : sinal(v)]);
		const usados = Object.values(e.atribRolagem ?? {}).filter((x) => x !== "");
		const linhas = ATRIBUTOS.map((k, j) => {
			if (m.emOrdem) return `<tr><th>${NOME_ATRIBUTO[k]}</th><td>${sinal(r.valores[j] ?? 0)}${r.rolagens ? ` <small class="t20c-mudo">(rolou ${r.rolagens[j]})</small>` : ""}</td>${colRaca(k)}</tr>`;
			const atual = e.atribRolagem?.[k] ?? "";
			return `<tr><th>${NOME_ATRIBUTO[k]}</th><td><select data-campo="atribRolagem.${k}"><option value="">—</option>${opcoesDeValor
				.map(([i, rotulo]) => `<option value="${i}" ${String(atual) === String(i) ? "selected" : ""} ${usados.includes(String(i)) && String(atual) !== String(i) ? "disabled" : ""}>${rotulo}</option>`)
				.join("")}</select></td>${colRaca(k)}</tr>`;
		}).join("");
		const topo = r.rolagens
			? `<p>Rolagens: ${r.rolagens.map((t, i) => `<span class="t20c-chip">${t} → ${sinal(r.valores[i])}</span>`).join(" ")}${r.descartados?.length ? ` <small class="t20c-mudo">descartado: ${r.descartados.join(", ")}</small>` : ""} ${botaoDeRolar(app)}</p>`
			: `<p>Valores: ${r.valores.map((v) => `<span class="t20c-chip">${sinal(v)}</span>`).join(" ")}</p>`;
		const sobra = r.valores.length > 6 && !m.emOrdem ? `<p class="t20c-mudo">Você tem ${r.valores.length} valores: escolha seis.</p>` : "";
		return `${alternador}${topo}${sobra}
			<table class="t20c-atributos"><thead><tr><th></th><th>Valor</th><th>Raça</th><th>Total</th></tr></thead><tbody>${linhas}</tbody></table>`;
	},
	erro(app) {
		const e = app.estado;
		const m = app.metodo;
		if (m.tipo === "pontos") return pontosGastos(e.base) > m.pontos ? `Você gastou mais de ${m.pontos} pontos.` : null;
		if (m.tipo === "valkaria") {
			if (!e.valkaria?.dados) return "Role os 7d6.";
			const aplicados = e.valkaria.dados.filter((_, i) => e.valkaria.destino?.[i]).length;
			return aplicados < e.valkaria.dados.length ? "Aplique cada dado em um atributo." : null;
		}
		const r = app.rolagemAtual;
		if (!r) return "Role os atributos.";
		if (m.emOrdem) return null;
		const usados = ATRIBUTOS.map((k) => e.atribRolagem?.[k]).filter((x) => x !== undefined && x !== "");
		if (usados.length < 6 || new Set(usados).size < 6) return "Distribua um valor em cada atributo.";
		return null;
	},
	acoes: {
		mais(app, el) {
			const k = el.dataset.atr;
			app.estado.base[k] = Math.min(4, (Number(app.estado.base[k]) || 0) + 1);
		},
		menos(app, el) {
			const k = el.dataset.atr;
			const novo = (Number(app.estado.base[k]) || 0) - 1;
			app.estado.base[k] = Math.max(-1, novo);
		},
		async rolar(app) {
			if (!rolagensRestantes(app)) return ui.notifications.warn("O mestre não liberou mais rolagens de atributo para esta ficha.");
			const m = app.metodo;
			const r = m.tipo === "valkaria" ? await rolarValkaria() : await rolarMetodo(m);
			if (m.tipo === "valkaria") app.estado.valkaria = { dados: r.dados, destino: {} };
			else app.estado.rolagem = { metodo: m.id, rolagens: r.rolagens, valores: r.valores, descartados: r.descartados };
			app.estado.atribRolagem = {};
			// Fica na ficha: fechar e abrir o assistente não dá uma rolagem nova.
			const ultima = m.tipo === "valkaria" ? { metodo: m.id, dados: r.dados } : { metodo: m.id, rolagens: r.rolagens, valores: r.valores, descartados: r.descartados };
			await app.actor.setFlag(MODULE_ID, "atributosRolados", { vezes: (Number(rolados(app).vezes) || 0) + 1, ultima });
			await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: app.actor }), flavor: textoDaRolagem(m, r), rolls: r.rolls });
		}
	}
};

/* -------------------------------------------- 2. raça */

const PASSO_RACA = {
	id: "raca",
	titulo: "Raça",
	dica: "A raça modifica seus atributos e dá habilidades raciais (JdA cap. 1).",
	render(app) {
		// Filtro "aumenta": a raça precisa aumentar todos os atributos marcados (fixo ou à escolha); as de bônus fixo
		// vêm primeiro, das que mais aumentam para as que menos.
		const filtro = lista(app.estado.filtroRaca);
		const soFixo = Boolean(app.estado.filtroRacaFixo);
		const vale = (r, k) => (soFixo ? aumentoDaRaca(r, k) >= 1 : aumentoDaRaca(r, k) > 0);
		const peso = (r) => filtro.reduce((s, k) => s + aumentoDaRaca(r, k), 0);
		const todas = [...app.c.racas];
		const racas = todas.filter((r) => filtro.every((k) => vale(r, k))).sort((a, b) => peso(b) - peso(a) || a.name.localeCompare(b.name));
		const filtros = `<div class="t20c-filtros"><span>Aumenta:</span>
			<div class="t20c-alternador">${ATRIBUTOS.map((k) => `<button type="button" data-campo="filtroRaca" data-lista data-valor="${k}" class="${filtro.includes(k) ? "ativo" : ""}" data-tooltip="Raças que aumentam ${NOME_ATRIBUTO[k] ?? SIGLA[k]}">${SIGLA[k]} <small>${todas.filter((r) => vale(r, k)).length}</small></button>`).join("")}</div>
			<label class="t20c-check"><input type="checkbox" data-campo="filtroRacaFixo" ${soFixo ? "checked" : ""}> Só bônus fixo (sem as de atributo à escolha)</label>
		</div>`;
		const resumo = (r) =>
			ATRIBUTOS.filter((k) => r.system?.atributos?.[k])
				.map((k) => `${SIGLA[k]} ${sinal(r.system.atributos[k])}`)
				// O texto da escolha vem preenchido até em raças sem escolha (Anão): só conta com atributos para escolher.
				.concat(temEscolhaDeAtributo(r) ? [escapar(r.system.atributosDinamicos.description)] : [])
				.join(", ");
		const cartoes = racas.map((r) => cartao({ campo: "raca", valor: r.uuid, nome: r.name, img: r.img, sub: `${resumo(r)}<br>${escapar(r.livro)}`, selecionado: r.uuid === app.estado.raca, dica: { uuid: r.uuid } })).join("");
		let detalhe = "";
		const raca = app.raca;
		if (raca) {
			const aberta = game.settings.get("tormenta20", "openRaces");
			const din = raca.system?.atributosDinamicos ?? {};
			const escolhiveis = aberta ? ATRIBUTOS : (din.value ?? []);
			const poderes = (raca.system?.grants ?? []).flatMap((g) => (g.choices ?? []).map((c) => [app.nomeDe(c.uuid), c.uuid])).filter(([n]) => n);
			detalhe = `<div class="t20c-detalhe"><h3>${escapar(raca.name)}</h3>
				${poderes.length ? `<p><strong>Habilidades raciais:</strong> ${poderes.map(([n, u]) => termo(n, u)).join(" ")}</p>` : ""}
				${
					escolhiveis.length
						? `<p><strong>Escolha:</strong> ${escapar(aberta ? "Raças Abertas: distribua os modificadores da raça" : din.description)}</p>
					<div class="t20c-linha">${escolhiveis
						.map((k) => `<label class="t20c-num">${SIGLA[k]} <input type="number" step="1" ${aberta ? "" : 'min="0"'} data-campo="escolhaRacial.${k}" value="${Number(app.estado.escolhaRacial?.[k]) || 0}"></label>`)
						.join("")}</div>`
						: ""
				}${renderGolem(app)}</div>`;
		}
		const vazio = racas.length ? "" : `<p class="t20c-vazio">Nenhuma raça aumenta ${filtro.map((k) => SIGLA[k]).join(" e ")}${soFixo ? " com bônus fixo" : ""}.</p>`;
		return `${detalhe}${filtros}${busca(".t20c-cartao")}${vazio}<div class="t20c-cartoes">${cartoes}</div>`;
	},
	erro(app) {
		const raca = app.raca;
		if (!raca) return "Escolha uma raça.";
		const aberta = game.settings.get("tormenta20", "openRaces");
		const din = raca.system?.atributosDinamicos ?? {};
		if (!aberta && !(din.value ?? []).length) return erroDoGolem(app);
		const opcoes = alternativas(racaComoDocumento(raca), aberta);
		if (!opcoes) return erroDoGolem(app);
		const valores = ATRIBUTOS.map((k) => Number(app.estado.escolhaRacial?.[k]) || 0).filter((v) => v);
		const escolha = (aberta ? valores : valores).sort((a, b) => b - a).join(",");
		return opcoes.includes(escolha) ? erroDoGolem(app) : `Escolha os atributos da raça conforme a regra (${escapar(aberta ? "Raças Abertas" : din.description)}).`;
	}
};

/* -------------------------------------------- 3. classe */

const DEVOCAO = { obrigatoria: "Devoção obrigatória", proibida: "Não pode ter devoção" };

const PASSO_CLASSE = {
	id: "classe",
	titulo: "Classe",
	dica: "A classe define seus pontos de vida e de mana, perícias, proficiências e habilidades. As classes variantes da Heróis de Arton substituem a classe básica (JdA cap. 1; HdA cap. 1).",
	render(app) {
		if (!app.d?.CLASSES) return `<p class="t20c-aviso">As tabelas de classes ainda não foram geradas (scripts/criador/dados.mjs).</p>`;
		const P = app.d.PERICIAS;
		// Só as classes que estão nos compêndios: sem o Suplementos de Arton, as variantes não existem, e escolher uma
		// quebrava a criação no meio.
		const classes = Object.entries(app.d.CLASSES)
			.filter(([, c]) => app.c.itens.some((i) => i.uuid === c.uuid))
			.sort((a, b) => a[1].nome.localeCompare(b[1].nome));
		const cartoes = classes
			.map(([slug, c]) => {
				const img = app.c.itens.find((i) => i.uuid === c.uuid)?.img;
				const base = c.variante ? `variante de ${escapar(app.d.CLASSES[c.variante]?.nome ?? c.variante)} · ` : "";
				return cartao({ campo: "classe", valor: slug, nome: c.nome, img, sub: `PV ${c.pv?.inicial} + Con, ${c.pv?.porNivel}/nível · PM ${c.pm?.porNivel}/nível<br>${base}${escapar(c.fonte ?? "")}`, selecionado: slug === app.estado.classe, dica: { uuid: c.uuid } });
			})
			.join("");
		const c = app.classe;
		let detalhe = "";
		if (c) {
			const fixas = (c.pericias?.fixas ?? [])
				.map((f, i) => {
					const x = fixaComoEscolha(f, P);
					return Array.isArray(x)
						? `<span class="t20c-ou">${x.map((k) => `<label><input type="radio" name="fixa${i}" data-campo="fixas.${i}" value="${k}" ${app.estado.fixas?.[i] === k ? "checked" : ""}> ${escapar(nomePericia(app, k))}</label>`).join(" ou ")}</span>`
						: `<span class="t20c-chip">${escapar(nomePericia(app, x))}</span>`;
				})
				.join(" ");
			// Livres sem as obrigatórias; a lista guardada é limpa para o limite (data-max) contar certo.
			const { definidas, falta } = app.obrigatoriasDaClasse();
			const escolhidas = (app.estado.periciasClasse = app.periciasLivres());
			const opcoes = [...new Set(expandirPericias(c.pericias?.opcoes, P))]
				.filter((k) => !definidas.has(k))
				.map((k) => `<label class="t20c-check ${falta ? "t20c-mudo" : ""}"><input type="checkbox" data-campo="periciasClasse" data-lista data-max="${app.escolhaDaClasse}" value="${k}" ${escolhidas.includes(k) ? "checked" : ""} ${falta ? "disabled" : ""}> ${escapar(nomePericia(app, k))}</label>`)
				.join("");
			const nivel1 = (c.niveis?.["1"] ?? [])
				.map((h) => (h.poder ? '<span class="t20c-chip">Poder de classe</span>' : `${termo(`${h.nome}${h.detalhe ? ` ${h.detalhe}` : ""}`, h.uuid ?? (h.novo ? ITENS_DO_LIVRO + h.novo : null))}${h.uuid || h.novo || h.escolha ? "" : ' <small class="t20c-mudo">(adicione à mão)</small>'}`))
				.join(" ");
			const regra = c.devocaoRegra?.nota;
			detalhe = `<div class="t20c-detalhe"><h3>${escapar(c.nome)}</h3>
				<p><strong>PV:</strong> ${c.pv?.inicial} + Constituição (${c.pv?.porNivel} + Con por nível) · <strong>PM:</strong> ${c.pm?.porNivel} por nível${c.proficiencias?.length ? ` · <strong>Proficiências:</strong> ${c.proficiencias.join(", ")}` : ""}</p>
				<p><strong>Perícias obrigatórias:</strong> ${fixas}</p>
				${c.pericias?.escolha ? `<p><strong>Mais ${app.escolhaDaClasse} à escolha</strong>${app.escolhaDaClasse < c.pericias.escolha ? " (Inculto: duas a menos)" : ""} (${escolhidas.length}/${app.escolhaDaClasse})${falta ? ' <span class="t20c-aviso">Escolha primeiro entre as obrigatórias acima.</span>' : ""}:</p><div class="t20c-grade">${opcoes}</div>` : ""}
				<p><strong>1º nível:</strong> ${nivel1 || "—"}</p>
				${escolhasDoNivel(app, c, 1, "n1_")}
				${c.magias ? `<p><strong>Magias:</strong> ${c.magias.tipo === "arc" ? "arcanas" : "divinas"}, ${app.magiasIniciais} no 1º nível.</p>` : ""}
				${c.devocao ? `<p class="t20c-mudo">${DEVOCAO[c.devocao] ?? escapar(c.devocao)}${regra ? `: ${escapar(regra)}` : "."}</p>` : ""}
				${c.nota ? `<p class="t20c-mudo">${escapar(c.nota)}</p>` : ""}
			</div>`;
		}
		return `${detalhe}${busca(".t20c-cartao")}<div class="t20c-cartoes">${cartoes}</div>`;
	},
	erro(app) {
		const c = app.classe;
		if (!c) return "Escolha uma classe.";
		const P = app.d?.PERICIAS;
		const faltaFixa = (c.pericias?.fixas ?? []).some((f, i) => Array.isArray(fixaComoEscolha(f, P)) && !app.estado.fixas?.[i]);
		if (faltaFixa) return "Escolha entre as perícias alternativas da classe.";
		if (app.periciasLivres().length < app.escolhaDaClasse) return `Escolha ${app.escolhaDaClasse} perícias da classe.`;
		return erroDasEscolhas(app, c, 1, "n1_");
	}
};

/* -------------------------------------------- 4. origem */

const TIPO_ORIGEM = { basica: "Origens comuns (Jogo do Ano)", especial: "Origens de Heróis de Arton", regional: "Origens regionais (Atlas de Arton)" };

const PASSO_ORIGEM = {
	id: "origem",
	visivel: (app) => !app.semOrigem,
	titulo: "Origem",
	dica: "Origem comum: os itens e dois benefícios da lista (duas perícias, dois poderes ou uma de cada; o poder único só para quem tem a origem). As origens de Heróis de Arton e as regionais do Atlas entram no lugar da comum e dão um benefício fixo; a regional exige ser nativo da região (JdA p. 85; HdA p. 46; Atlas p. 470).",
	render(app) {
		if (!app.d?.ORIGENS) return `<p class="t20c-aviso">As tabelas de origens ainda não foram geradas.</p>`;
		const grupos = Object.keys(TIPO_ORIGEM)
			.map((tipo) => {
				const origens = Object.entries(app.d.ORIGENS)
					.filter(([, o]) => (o.tipo ?? "basica") === tipo)
					.sort((a, b) => a[1].nome.localeCompare(b[1].nome));
				if (!origens.length) return "";
				const cartoes = origens.map(([slug, o]) => cartao({ campo: "origem", valor: slug, nome: o.nome, sub: escapar([o.regiao, o.fonte].filter(Boolean).join(" · ")), selecionado: slug === app.estado.origem, dica: { origem: slug } })).join("");
				return `<section class="t20c-grupo"><h3 class="t20c-subtitulo">${TIPO_ORIGEM[tipo]}</h3><div class="t20c-cartoes t20c-cartoes-texto">${cartoes}</div></section>`;
			})
			.join("");
		const o = app.origem;
		let detalhe = "";
		if (o) {
			const P = app.d.PERICIAS;
			const itens = (o.itens ?? [])
				.map((it, i) =>
					it.escolha
						? `<label>Escolha: <select data-campo="origemItens.${i}">${it.escolha.map((x, j) => `<option value="${j}" ${Number(app.estado.origemItens?.[i]) === j ? "selected" : ""}>${escapar(x.nome)}</option>`).join("")}</select></label>`
						: `<span class="t20c-chip" ${it.uuid ? `data-dica-uuid="${escapar(it.uuid)}"` : ""}>${escapar(it.nome)}${it.qtd ? ` ×${it.qtd}` : ""}${it.uuid || it.dinheiro ? "" : " <small>(à mão)</small>"}</span>`
				)
				.join(" ");
			if ((o.tipo ?? "basica") === "basica") {
				const marcados = app.beneficios();
				const ctx = app.contexto();
				// Perícia que a classe já treina não pode ser um benefício (seria escolhida duas vezes).
				const daClasse = app.treinadasPelaClasse();
				app.estado.beneficios = marcados;
				const pericias = [...new Set(expandirPericias(o.pericias, P))]
					.map((k) => {
						const repetida = daClasse.has(k);
						return `<label class="t20c-check ${repetida ? "t20c-mudo" : ""}"><input type="checkbox" data-campo="beneficios" data-lista data-max="${app.maxBeneficios}" value="p:${k}" ${marcados.includes(`p:${k}`) ? "checked" : ""} ${repetida ? "disabled" : ""}> ${escapar(nomePericia(app, k))} <small>${repetida ? "(já treinada pela classe)" : "(perícia)"}</small></label>`;
					})
					.join("");
				const poderes = [...(o.poderes ?? []), ...(o.unico ? [{ ...o.unico, unico: true }] : [])]
					.map((p) => {
						const item = p.uuid ? app.c.itens.find((i) => i.uuid === p.uuid) : null;
						const s = item ? situacao(item, ctx) : { estado: true, linhas: [] };
						return `<label class="t20c-check ${p.uuid ? "" : "t20c-mudo"}"><input type="checkbox" data-campo="beneficios" data-lista data-max="${app.maxBeneficios}" value="u:${escapar(p.uuid ?? "")}" ${p.uuid ? "" : "disabled"} ${marcados.includes(`u:${p.uuid}`) ? "checked" : ""}> ${termo(p.nome, p.uuid, "t20c-termo")} <small>(${p.unico ? "poder único" : "poder"})</small>${seloPrerequisito(s)}</label>`;
					})
					.join("");
				detalhe = `<div class="t20c-detalhe"><h3>${escapar(o.nome)}</h3>
					<p><strong>Itens:</strong> ${itens || "—"}</p>
					<p><strong>Benefícios</strong> (${marcados.length}/${app.maxBeneficios})${app.maxBeneficios < 2 ? " · Origem em Construção" : ""}:</p><div class="t20c-grade">${pericias}${poderes}</div></div>`;
			} else {
				const oficio = (o.pericias ?? []).includes("ofic")
					? `<p><strong>Ofício:</strong> <select data-campo="oficioOrigem"><option value="">—</option>${oficios(P)
							.map((k) => `<option value="${k}" ${app.estado.oficioOrigem === k ? "selected" : ""}>${escapar(nomePericia(app, k))}</option>`)
							.join("")}</select></p>`
					: "";
				const poderes = (o.poderes ?? [])
					.map((p, i) =>
						p.escolha
							? `<select class="t20c-em-linha" data-campo="origemPoderes.${i}">${p.escolha.map((x, j) => `<option value="${j}" ${(Number(app.estado.origemPoderes?.[i]) || 0) === j ? "selected" : ""}>${escapar(x.nome)}</option>`).join("")}</select>`
							: termo(p.nome, p.uuid)
					)
					.join(" ");
				const daOrigem = app.periciasDaOrigem();
				const ocupadas = new Set([...app.treinadasPelaClasse(), ...daOrigem.map((x) => x.pericia).filter(Boolean)]);
				const trocas = daOrigem
					.filter((x) => x.repetida)
					.map((x) => {
						const opcoes = app
							.listaDaClasse()
							.filter((k) => k === x.pericia || !ocupadas.has(k))
							.sort((a, b) => nomePericia(app, a).localeCompare(nomePericia(app, b)))
							.map((k) => `<option value="${k}" ${k === x.pericia ? "selected" : ""}>${escapar(nomePericia(app, k))}</option>`)
							.join("");
						return `<p class="t20c-aviso">${escapar(nomePericia(app, x.original))} já é treinada pela classe: escolha outra perícia da classe <select class="t20c-em-linha" data-campo="origemTroca.${x.original}"><option value="">—</option>${opcoes}</select></p>`;
					})
					.join("");
				detalhe = `<div class="t20c-detalhe"><h3>${escapar(o.nome)}</h3>
					${o.regiao ? `<p class="t20c-aviso">Origem regional: o personagem precisa ser nativo de ${escapar(o.regiao)} ou ter crescido lá.</p>` : ""}
					<p><strong>Benefício:</strong> ${escapar(o.beneficio ?? "")}</p>
					${trocas}
					<p><strong>Perícias treinadas:</strong> ${(o.pericias ?? []).filter((k) => k !== "ofic").map((k) => `<span class="t20c-chip">${escapar(nomePericia(app, k))}</span>`).join(" ") || "—"} ${o.unico ? `· <strong>Poder:</strong> ${termo(o.unico.nome, o.unico.uuid, "t20c-termo")}` : ""}</p>
					${poderes ? `<p><strong>Também recebe:</strong> ${poderes}</p>` : ""}
					${oficio}
					<p><strong>Itens:</strong> ${itens || "—"}</p></div>`;
			}
		}
		return `${detalhe}${busca(".t20c-cartao")}${grupos}`;
	},
	erro(app) {
		const o = app.origem;
		if (!o) return "Escolha uma origem.";
		if ((o.tipo ?? "basica") === "basica") return app.beneficios().length < app.maxBeneficios ? (app.maxBeneficios < 2 ? "Escolha o benefício da origem." : "Escolha dois benefícios da origem.") : null;
		if ((o.pericias ?? []).includes("ofic") && !app.estado.oficioOrigem) return "Escolha o Ofício da origem.";
		const semTroca = app.periciasDaOrigem().find((x) => x.repetida && !x.pericia);
		return semTroca ? `${nomePericia(app, semTroca.original)} já é treinada pela classe: escolha outra perícia da classe.` : null;
	}
};

/* -------------------------------------------- 2b. idade (regra opcional) */

/** Complicações de idade escolhidas (só as que existem e até o número que a faixa pede). */
function complicacoesDeIdade(app) {
	const n = complicacoesPedidas(app.idade, app.estado.jaViCoisas);
	return lista1(app.estado.complicacoesIdade).filter((id) => COMPLICACOES_DE_IDADE.some((c) => c.id === id)).slice(0, n);
}

const PASSO_IDADE = {
	id: "idade",
	titulo: "Idade",
	dica: "Opcional (Heróis de Arton, p. 288): a faixa etária muda atributos e dá habilidades. De adulto em diante vêm complicações de idade, que funcionam como complicações comuns; de maduro em diante, níveis extras, que você sobe com o assistente de nível depois de criar.",
	visivel: () => opcional("idades"),
	render(app) {
		const f = app.idade;
		const raca = app.raca?.name ?? "";
		const faixaTexto = (x) => {
			const { min, max } = idadeDaRaca(x, raca);
			const mods = Object.entries(x.atributos ?? {}).map(([k, v]) => `${SIGLA[k]} ${sinal(v)}`).join(", ");
			return [`${min}${max ? `–${max}` : "+"} anos`, mods, x.niveis_extras ? `+${x.niveis_extras} nível${x.niveis_extras > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ");
		};
		const cartoes = FAIXAS.map(
			(x) => `<button type="button" class="t20c-cartao ${f.id === x.id ? "selecionado" : ""}" data-campo="idade" data-valor="${x.id}" data-busca="${escapar(x.nome)}"><span class="t20c-sem-img"><i class="fa-solid fa-hourglass-half"></i></span><span class="t20c-cartao-texto"><strong>${escapar(x.nome)}</strong><small>${escapar(faixaTexto(x))}</small></span></button>`
		).join("");
		const { min, max } = idadeDaRaca(f, raca);
		const habilidades = (f.habilidades ?? []).map((h) => `<li><strong>${escapar(h.nome)}.</strong> ${escapar(h.efeito)}</li>`).join("");
		let extra = "";
		if (f.id === "adulto") {
			extra += `<label class="t20c-check"><input type="checkbox" data-campo="jaViCoisas" ${app.estado.jaViCoisas ? "checked" : ""}> Aceitar <strong>Já Vi Coisas</strong>: um poder geral a mais e uma complicação de idade</label>`;
			if (app.estado.jaViCoisas) {
				extra += `<p><strong>Poder geral de Já Vi Coisas</strong> (${lista1(app.estado.poderIdade).length}/1):</p>
					${listaDeEscolhas(app, { campo: "poderIdade", itens: poderesGerais(app.c, raca), contexto: app.contexto(), max: 1, filtros: true, raca })}`;
			}
		}
		const n = complicacoesPedidas(f, app.estado.jaViCoisas);
		if (n) {
			const marcadas = complicacoesDeIdade(app);
			const opcoesComp = COMPLICACOES_DE_IDADE.map(
				(c) => `<label class="t20c-check" data-tooltip="${escapar(c.efeito)}"><input type="checkbox" data-campo="complicacoesIdade" data-lista data-max="${n}" value="${c.id}" ${marcadas.includes(c.id) ? "checked" : ""}> ${escapar(c.nome)}${c.mudancas.length ? ' <small class="t20c-mudo">(na ficha)</small>' : ""}</label>`
			).join("");
			extra += `<p><strong>Complicações de idade</strong> (${marcadas.length}/${n}). Passe o mouse para ler o efeito.</p><div class="t20c-grade">${opcoesComp}</div>`;
		}
		if (f.niveis_extras) extra += `<p class="t20c-aviso">Começa ${f.niveis_extras} nível${f.niveis_extras > 1 ? "s" : ""} acima do grupo. Depois de criar, a ficha fica com a XP do ${1 + f.niveis_extras}º nível: suba com o assistente de nível.</p>`;
		if (f.id === "crianca") extra += `<p class="t20c-mudo">Crianças não têm origem: o passo de origem some.</p>`;
		if (f.id === "adolescente") extra += `<p class="t20c-mudo">Origem em Construção: a origem comum dá um benefício só. Com uma origem de benefício único (Heróis de Arton, Atlas), a classe treina uma perícia a menos.</p>`;
		const detalhe = `<div class="t20c-detalhe"><h3>${escapar(f.nome)}</h3>
			<p><label>Idade: <input type="number" class="t20c-em-linha" style="width:5em" data-campo="idadeAnos" min="${min}" ${max ? `max="${max}"` : ""} value="${Number(app.estado.idadeAnos) || ""}" placeholder="${min}"></label> <small class="t20c-mudo">(${min}${max ? `–${max}` : "+"} anos para ${escapar(raca || "humanos")})</small></p>
			${habilidades ? `<ul class="t20c-lista">${habilidades}</ul>` : `<p class="t20c-mudo">${escapar(f.nota ?? "Sem modificadores.")}</p>`}
			${extra}</div>`;
		return `${detalhe}<div class="t20c-cartoes t20c-cartoes-texto">${cartoes}</div>`;
	},
	erro(app) {
		if (!opcional("idades")) return null;
		const f = app.idade;
		if (f.id === "adulto" && app.estado.jaViCoisas && !lista1(app.estado.poderIdade).length) return "Escolha o poder geral de Já Vi Coisas.";
		const n = complicacoesPedidas(f, app.estado.jaViCoisas);
		if (complicacoesDeIdade(app).length < n) return `Escolha ${n} complicaç${n > 1 ? "ões" : "ão"} de idade.`;
		return null;
	}
};

/* -------------------------------------------- 4b. complicação (regra opcional) */

/** Complicações que a classe do 1º nível pode pegar: as gerais e as da classe (a variante usa a lista da básica). */
function complicacoesDaCriacao(app) {
	const nomes = new Set([app.classe?.nome, app.d?.CLASSES?.[app.classe?.variante]?.nome].filter(Boolean).map(normalizar));
	const doCompendio = app.c.poderes.filter((p) => ehComplicacao(p) && (!classeDaComplicacao(p) || nomes.has(classeDaComplicacao(p))));
	// Repetidas entre pacotes: fica uma de cada nome.
	const porNome = new Map();
	for (const p of doCompendio) if (!porNome.has(normalizar(p.name))) porNome.set(normalizar(p.name), p);
	return [...porNome.values()].sort((a, b) => (classeDaComplicacao(a) ? 1 : 0) - (classeDaComplicacao(b) ? 1 : 0) || a.name.localeCompare(b.name));
}

/** A complicação escolhida: { nome, uuid?, extra?, classe } ou null. */
function complicacaoEscolhida(app) {
	const v = app.estado.complicacao;
	if (!v || !opcional("complicacoes")) return null;
	if (v.startsWith("extra:")) {
		const x = COMPLICACOES_EXTRAS.find((e) => e.id === v.slice(6));
		return x ? { nome: x.nome, extra: x, classe: null } : null;
	}
	const p = complicacoesDaCriacao(app).find((i) => i.uuid === v);
	return p ? { nome: p.name, uuid: p.uuid, classe: classeDaComplicacao(p) } : null;
}

const PASSO_COMPLICACAO = {
	id: "complicacao",
	titulo: "Complicação",
	dica: "Opcional (Heróis de Arton, p. 282): escolha uma complicação, geral ou da sua classe, e ganhe um poder geral a mais, cumprindo os pré-requisitos. O poder de uma complicação de classe só vale enquanto pelo menos metade dos seus níveis for nessa classe. Complicações com † são comportamentais: violar tira todos os PM até o dia seguinte.",
	visivel: () => opcional("complicacoes"),
	render(app) {
		const lista = complicacoesDaCriacao(app);
		const atual = app.estado.complicacao ?? "";
		const sub = (p) => `${classeDaComplicacao(p) ? `de ${escapar(app.classe?.nome ?? "")}` : "geral"}${COMPORTAMENTAIS.has(normalizar(p.name)) ? " · comportamental †" : ""}`;
		const cartoes = [
			`<button type="button" class="t20c-cartao ${!atual ? "selecionado" : ""}" data-campo="complicacao" data-valor=""><span class="t20c-sem-img"><i class="fa-solid fa-ban"></i></span><span class="t20c-cartao-texto"><strong>Nenhuma</strong><small>Sem poder extra</small></span></button>`,
			...lista.map((p) => cartao({ campo: "complicacao", valor: p.uuid, nome: p.name, img: p.img, sub: sub(p), selecionado: p.uuid === atual, dica: { uuid: p.uuid } })),
			...COMPLICACOES_EXTRAS.map((x) => `<button type="button" class="t20c-cartao ${atual === `extra:${x.id}` ? "selecionado" : ""}" data-campo="complicacao" data-valor="extra:${x.id}" data-nome="${escapar(x.nome)}" data-busca="${escapar(`${x.nome} ${x.sub}`)}" data-tooltip="${escapar(x.descricao.replace(/<[^>]+>/g, " "))}"><span class="t20c-sem-img"><i class="fa-solid fa-face-frown"></i></span><span class="t20c-cartao-texto"><strong>${escapar(x.nome)}</strong><small>geral · ${escapar(x.sub)}</small></span></button>`)
		].join("");
		const escolhida = complicacaoEscolhida(app);
		let detalhe = "";
		if (escolhida) {
			const gerais = poderesGerais(app.c, app.raca?.name);
			detalhe = `<div class="t20c-detalhe"><h3>${escapar(escolhida.nome)}</h3>
				${escolhida.classe ? `<p class="t20c-mudo">Complicação de classe: o poder extra só vale enquanto pelo menos metade dos seus níveis for em ${escapar(app.classe?.nome ?? "")}.</p>` : ""}
				<p><strong>Poder geral extra</strong> (${lista1(app.estado.poderComplicacao).length}/1):</p>
				${listaDeEscolhas(app, { campo: "poderComplicacao", itens: gerais, contexto: app.contexto(), max: 1, filtros: true, raca: app.raca?.name })}</div>`;
		}
		return `${detalhe}${busca(".t20c-cartao")}<div class="t20c-cartoes t20c-cartoes-texto">${cartoes}</div>`;
	},
	erro(app) {
		if (!opcional("complicacoes") || !app.estado.complicacao) return null;
		if (!complicacaoEscolhida(app)) return "A complicação escolhida não é desta classe: escolha outra.";
		return lista1(app.estado.poderComplicacao).length ? null : "Escolha o poder geral que a complicação dá.";
	}
};
const lista1 = (v) => [v ?? []].flat().filter(Boolean);

/* -------------------------------------------- 5. divindade */

/** Divindades que a classe permite e quantos poderes concedidos o devoto recebe. */
function regraDeDevocao(app) {
	const c = app.classe;
	const regra = c?.devocaoRegra ?? {};
	const obrigatoria = c?.devocao === "obrigatoria";
	let deuses = Object.entries(app.d?.DIVINDADES ?? {}).filter(daEpoca);
	// Devoções Abertas (HdA p. 281): druidas e paladinos também escolhem qualquer deus maior.
	// Os deuses da Guerra Artoniana não estão nas listas das classes: valem os devotos do próprio deus (Tauron aceita paladinos).
	const minhas = [app.estado.classe, c?.variante].filter(Boolean);
	const daLista = ([k, d]) => regra.divindades.includes(k) || (d.era === "guerraArtoniana" && [d.devotosLista?.classes ?? []].flat().some((x) => minhas.includes(x)));
	if (Array.isArray(regra.divindades) && !opcional("devocoesAbertas")) deuses = deuses.filter(daLista);
	else if (Array.isArray(regra.divindades)) deuses = deuses.filter(([, d]) => d.status === undefined);
	// Devoto Fiel e Abençoado: deus maior (os deuses menores do Guia têm "status").
	else if (obrigatoria) deuses = deuses.filter(([, d]) => d.status === undefined);
	return { obrigatoria, deuses: deuses.sort((a, b) => a[1].nome.localeCompare(b[1].nome)), poderes: obrigatoria ? 2 : 1, panteao: Boolean(regra.panteao), bem: Boolean(regra.bem) };
}

/** Raça e classe escolhidas podem ser devotas do deus? (Classes de devoção obrigatória já vêm com a lista filtrada.) */
function devotoNaCriacao(app, deus) {
	return podeSerDevoto(deus, { raca: app.raca?.name ?? "", classes: [app.estado.classe, app.classe?.variante].filter(Boolean) });
}

const PASSO_DIVINDADE = {
	id: "divindade",
	titulo: "Divindade",
	dica: "Opcional, a não ser para clérigos, druidas, paladinos e frades, que são devotos e recebem dois poderes concedidos. O devoto segue as obrigações e restrições do deus (JdA p. 96).",
	visivel: (app) => app.classe?.devocao !== "proibida",
	render(app) {
		if (!app.d?.DIVINDADES) return `<p class="t20c-aviso">As tabelas de divindades ainda não foram geradas.</p>`;
		const r = regraDeDevocao(app);
		const especial = (valor, nome, sub, icone) => `<button type="button" class="t20c-cartao ${(app.estado.divindade ?? "") === valor ? "selecionado" : ""}" data-campo="divindade" data-valor="${valor}"><span class="t20c-sem-img"><i class="fa-solid ${icone}"></i></span><span class="t20c-cartao-texto"><strong>${nome}</strong><small>${sub}</small></span></button>`;
		const cartoes = [
			...(r.obrigatoria ? [] : [especial("", "Nenhuma", "Não é devoto", "fa-ban")]),
			...(r.panteao ? [especial("panteao", "Panteão", "Sem poder concedido: Devoção Ampla (+2 PM por patamar)", "fa-circle-nodes")] : []),
			...(r.bem ? [especial("bem", "O bem", "Sem poder concedido: Devoção Ampla (+2 PM por patamar)", "fa-sun")] : []),
			...r.deuses.map(([slug, d]) => cartao({ campo: "divindade", valor: slug, nome: d.nome, sub: escapar([d.titulo, d.fonte].filter(Boolean).join(" · ")), selecionado: slug === app.estado.divindade, dica: { divindade: slug } }))
		].join("");
		const d = app.divindade;
		let detalhe = "";
		if (d) {
			const itens = (d.poderes ?? []).map((p) => app.c.itens.find((i) => i.uuid === p.uuid)).filter(Boolean);
			const quem = devotoNaCriacao(app, d);
			const fora = !r.obrigatoria && !quem.pode;
			detalhe = `<div class="t20c-detalhe"><h3>${escapar(d.nome)}${d.titulo ? ` <small>${escapar(d.titulo)}</small>` : ""}</h3>
				${d.devotos ? `<p><strong>Devotos:</strong> ${escapar(d.devotos)}</p>` : ""}
				${fora ? `<p class="t20c-aviso">Nem a raça nem a classe estão entre os devotos deste deus. O mestre pode liberar com Devoções Abertas, nas regras opcionais.</p>` : ""}
				${d.energia ? `<p><strong>Energia:</strong> ${escapar(d.energia)}${d.armaPreferida ? ` · <strong>Arma preferida:</strong> ${escapar(d.armaPreferida)}` : ""}</p>` : ""}
				${d.obrigacoes ? `<p><strong>Obrigações e restrições:</strong> ${escapar(d.obrigacoes)}</p>` : ""}
				<p><strong>Poder${r.poderes > 1 ? "es" : ""} concedido${r.poderes > 1 ? "s" : ""}</strong> (${lista(app.estado.poderConcedido).length}/${Math.min(r.poderes, itens.length)}):</p>
				${listaDeEscolhas(app, { campo: "poderConcedido", itens, contexto: app.contexto(), max: r.poderes })}</div>`;
		}
		return `${detalhe}${busca(".t20c-cartao")}<div class="t20c-cartoes t20c-cartoes-texto">${cartoes}</div>`;
	},
	erro(app) {
		const r = regraDeDevocao(app);
		const e = app.estado;
		if (r.obrigatoria && !e.divindade) return `${app.classe.nome} precisa ser devoto.`;
		if (!app.divindade) return null;
		if (!r.obrigatoria && !devotoNaCriacao(app, app.divindade).pode) return `${app.raca?.name ?? "Sua raça"} e ${app.classe?.nome ?? "sua classe"} não estão entre os devotos de ${app.divindade.nome}.`;
		// Conta só os poderes que estão nos compêndios (sem o suplemento, um deus menor não tinha nada para escolher e o
		// passo nunca liberava).
		const disponiveis = (app.divindade.poderes ?? []).filter((p) => p.uuid && app.c.itens.some((i) => i.uuid === p.uuid)).length;
		const precisa = Math.min(r.poderes, disponiveis);
		return lista(e.poderConcedido).length < precisa ? `Escolha ${precisa} ${precisa > 1 ? "poderes concedidos" : "poder concedido"}.` : null;
	}
};

/* -------------------------------------------- 6. perícias */

const PASSO_CONCESSOES = {
	id: "concessoes",
	titulo: "Escolhas dos poderes",
	dica: "Alguns poderes da raça, da origem ou da classe dão outra escolha: uma perícia treinada, um bônus em perícia ou um poder (ex.: Versátil do humano, Deformidade do lefou, Estandarte Vivo).",
	visivel: (app) => app.fontes.length > 0,
	render(app) {
		const fontes = app.fontes;
		// Perícias treinadas por outras fontes (as escolhidas aqui continuam nas opções da própria vaga).
		const treinadas = new Set([...app.treinadas.entries()].filter(([, de]) => !fontes.some((f) => f.item.name === de)).map(([k]) => k));
		return renderConcessoes(app, fontes, { contexto: app.contexto(), treinadas, raca: app.raca?.name });
	},
	erro: (app) => erroDasConcessoes(app, app.fontes)
};

const PASSO_PERICIAS = {
	id: "pericias",
	titulo: "Perícias",
	dica: "Além das perícias da classe e da origem, Inteligência positiva dá esse número de perícias treinadas, de qualquer lista (JdA p. 17).",
	render(app) {
		const treinadas = app.treinadas;
		const extra = Math.max(0, app.atributos.int);
		const escolhidas = lista(app.estado.periciasInt);
		const jaTem = [...treinadas.entries()].filter(([, de]) => de !== "Inteligência");
		const todas = Object.entries(app.d?.PERICIAS ?? {}).sort((a, b) => a[1].localeCompare(b[1]));
		const opcoes = todas
			.filter(([k]) => !jaTem.some(([t]) => t === k))
			.map(([k, nome]) => `<label class="t20c-check"><input type="checkbox" data-campo="periciasInt" data-lista data-max="${extra}" value="${k}" ${escolhidas.includes(k) ? "checked" : ""}> ${escapar(nome)}</label>`)
			.join("");
		return `<p><strong>Treinadas pela classe, pela origem e pelos poderes:</strong> ${jaTem.map(([k, de]) => `<span class="t20c-chip">${escapar(nomePericia(app, k))} <small>${de}</small></span>`).join(" ") || "—"}</p>
			${extra ? `<p><strong>Pela Inteligência (${sinal(app.atributos.int)}):</strong> escolha ${extra} (${escolhidas.length}/${extra})</p><div class="t20c-grade">${opcoes}</div>` : `<p class="t20c-mudo">Inteligência ${sinal(app.atributos.int)}: nenhuma perícia extra.</p>`}`;
	},
	erro(app) {
		const extra = Math.max(0, app.atributos.int);
		return lista(app.estado.periciasInt).length < extra ? `Escolha ${extra} perícias pela Inteligência.` : null;
	}
};

/* -------------------------------------------- 7. magias */

/** Magias da classe até o círculo, nas escolas permitidas (bardo e druida escolhem três). */
export function magiasDisponiveis(c, classe, circuloMax, escolas) {
	const m = classe?.magias;
	if (!m) return [];
	const permitidas = m.escolherEscolas ? escolas : m.escolas;
	return c.magias
		.filter((s) => [m.tipo, "uni"].includes(s.system?.tipo) && (Number(s.system?.circulo) || 1) <= circuloMax && (!permitidas?.length || permitidas.includes(s.system?.escola)))
		.sort((a, b) => (a.system.circulo ?? 0) - (b.system.circulo ?? 0) || a.name.localeCompare(b.name));
}

const PASSO_MAGIAS = {
	id: "magias",
	titulo: "Magias",
	dica: "Arcanistas, bardos, clérigos, druidas e frades começam com magias de 1º círculo. Bardos e druidas escolhem três escolas de magia, para sempre (JdA cap. 1 e 4).",
	visivel: (app) => Boolean(app.classe?.magias),
	render(app) {
		const m = app.classe.magias;
		let escolas = "";
		if (m.escolherEscolas) {
			const marcadas = lista(app.estado.escolas);
			const todas = [...new Set(app.c.magias.filter((s) => [m.tipo, "uni"].includes(s.system?.tipo)).map((s) => s.system?.escola).filter(Boolean))].sort();
			escolas = `<p><strong>Escolas</strong> (${marcadas.length}/${m.escolherEscolas}):</p><div class="t20c-grade">${todas
				.map((k) => `<label class="t20c-check"><input type="checkbox" data-campo="escolas" data-lista data-max="${m.escolherEscolas}" value="${k}" ${marcadas.includes(k) ? "checked" : ""}> ${escapar(nomeEscola(k))}</label>`)
				.join("")}</div>`;
			if (marcadas.length < m.escolherEscolas) return `${escolas}<p class="t20c-mudo">Escolha as escolas para ver as magias.</p>`;
		}
		const itens = magiasDisponiveis(app.c, app.classe, 1, lista(app.estado.escolas));
		const n = app.magiasIniciais;
		return `${escolas}<p>${m.tipo === "arc" ? "Magias arcanas" : "Magias divinas"} de 1º círculo: escolha ${n} (${lista(app.estado.magias).length}/${n}).${m.nota ? ` <span class="t20c-mudo">${escapar(m.nota)}</span>` : ""}</p>
			${listaDeEscolhas(app, { campo: "magias", itens, max: n, extra: (s) => ` <small class="t20c-mudo">${escapar(nomeEscola(s.system?.escola))} · ${escapar(s.livro)}</small>` })}`;
	},
	erro(app) {
		const m = app.classe?.magias;
		if (!m) return null;
		if (m.escolherEscolas && lista(app.estado.escolas).length < m.escolherEscolas) return `Escolha ${m.escolherEscolas} escolas de magia.`;
		return lista(app.estado.magias).length < app.magiasIniciais ? `Escolha ${app.magiasIniciais} magias.` : null;
	}
};

/* -------------------------------------------- 8. equipamento */

const PASSO_EQUIPAMENTO = {
	id: "equipamento",
	titulo: "Equipamento",
	dica: "Você começa com os itens da origem, mochila, saco de dormir, traje de viajante, uma arma simples (e uma marcial, se tiver proficiência), armadura leve (ou brunea com proficiência em armaduras pesadas), escudo leve com proficiência em escudos, e T$ 4d6. Arcanistas começam sem armadura (JdA p. 140).",
	render(app) {
		const prof = new Set(app.classe?.proficiencias ?? []);
		// Só as armas das tabelas de armas (pastas Simples e Marciais): o Cajado arcano é esotérico (T$ 1.000), e
		// tocha, escudos, ferramentas e itens de origem também estão no compêndio como "arma".
		const armas = app.c.equipamentos.filter((i) => i.type === "arma" && i.pacote === "tormenta20.equipamentos" && ["Simples", "Marciais"].includes(i.pasta) && i.name !== "Ataque desarmado");
		const opcoesArma = (tipo, campo) =>
			`<select data-campo="${campo}"><option value="">—</option>${armas
				.filter((a) => a.system?.proficiencia === tipo)
				.sort((a, b) => a.name.localeCompare(b.name))
				.map((a) => `<option value="${a.uuid}" ${app.estado[campo] === a.uuid ? "selected" : ""}>${escapar(a.name)}</option>`)
				.join("")}</select>`;
		const arcanista = app.estado.classe === "arcanista";
		const armaduras = ["armadura de couro", "couro batido", "gibão de peles", ...(prof.has("pesadas") ? ["brunea"] : [])].map((n) => app.c.porNome.get(n)).filter(Boolean);
		const origemItens = (app.origem?.itens ?? []).map((it, i) => (it.escolha ? it.escolha[Number(app.estado.origemItens?.[i]) || 0]?.nome : it.nome)).filter(Boolean);
		return `<p><strong>Itens da origem:</strong> ${origemItens.map((n) => `<span class="t20c-chip">${escapar(n)}</span>`).join(" ") || "—"}</p>
			<p><strong>Sempre:</strong> <span class="t20c-chip">Ataque desarmado</span> <span class="t20c-chip">Mochila</span> <span class="t20c-chip">Saco de dormir</span> <span class="t20c-chip">Traje de viajante</span></p>
			<div class="t20c-form">
				<label>Arma simples ${opcoesArma("simples", "arma")}</label>
				${prof.has("marciais") ? `<label>Arma marcial ${opcoesArma("marcial", "marcial")}</label>` : ""}
				${arcanista ? `<p class="t20c-mudo">Arcanistas começam sem armadura.</p>` : `<label>Armadura <select data-campo="armadura"><option value="">—</option>${armaduras.map((a) => `<option value="${a.uuid}" ${app.estado.armadura === a.uuid ? "selected" : ""}>${escapar(a.name)}</option>`).join("")}</select></label>`}
				${prof.has("escudos") ? `<label class="t20c-check"><input type="checkbox" data-campo="escudo" ${app.estado.escudo ? "checked" : ""}> Escudo leve</label>` : ""}
				<label>Dinheiro (T$) <input type="number" min="0" data-campo="dinheiro" value="${Number(app.estado.dinheiro) || 0}"> <button type="button" class="t20c-mini" data-acao="dinheiro"><i class="fa-solid fa-dice"></i> 4d6</button></label>
			</div>`;
	},
	erro(app) {
		if (!app.estado.arma) return "Escolha a arma simples.";
		return null;
	},
	acoes: {
		async dinheiro(app) {
			const r = await new Roll("4d6").evaluate();
			app.estado.dinheiro = r.total;
			await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: app.actor }), flavor: "Dinheiro inicial (T$ 4d6)", rolls: [r] });
		}
	}
};

/* -------------------------------------------- 9. toques finais */

const PASSO_FINAL = {
	id: "final",
	titulo: "Toques finais",
	dica: "Confira tudo antes de criar. PV, PM, Defesa e perícias são calculados pela ficha.",
	render(app) {
		const a = app.atributos;
		const linha = (rotulo, valor) => `<tr><th>${rotulo}</th><td>${valor || "—"}</td></tr>`;
		const pericias = [...app.treinadas.keys()].map((k) => escapar(nomePericia(app, k))).join(", ");
		const o = app.origem;
		const fixos = o && o.tipo !== "basica" ? [o.unico?.nome, ...(o.poderes ?? []).map((p, i) => (p.escolha ? p.escolha[Number(app.estado.origemPoderes?.[i]) || 0]?.nome : p.nome))] : [];
		const esc = escolhasDasConcessoes(app, app.fontes);
		const concessoes = [
			...esc.pericias.map((p) => `${nomePericia(app, p.pericia)} (${p.fonte})`),
			...esc.bonus.map((b) => `+${b.valor} em ${nomePericia(app, b.pericia)} (${b.fonte})`),
			...esc.poderes.map((u) => app.nomeDe(u))
		]
			.map(escapar)
			.join(", ");
		const beneficios = [...app.beneficios().map((b) => (b.startsWith("p:") ? nomePericia(app, b.slice(2)) : app.nomeDe(b.slice(2)))), ...fixos]
			.filter(Boolean)
			.map(escapar)
			.join(", ");
		return `<label class="t20c-nome">Nome <input type="text" data-campo="nome" value="${escapar(app.estado.nome)}"></label>
			<table class="t20c-resumo">
				${linha("Atributos", ATRIBUTOS.map((k) => `${SIGLA[k]} ${sinal(a[k])}`).join(" · "))}
				${linha("Raça", `${escapar(app.raca?.name)}${resumoDoGolem(app) ? ` (${escapar(resumoDoGolem(app))})` : ""}`)}
				${linha("Classe", escapar(app.classe?.nome))}
				${linha("Origem", `${escapar(app.origem?.nome ?? "")}${beneficios ? ` (${beneficios})` : ""}`)}
				${concessoes ? linha("Escolhas dos poderes", concessoes) : ""}
				${app.idade && app.idade.id !== "jovem" ? linha("Idade", `${escapar(app.idade.nome)}${Number(app.estado.idadeAnos) ? ` (${Number(app.estado.idadeAnos)} anos)` : ""}${complicacoesDeIdade(app).length ? ` · ${complicacoesDeIdade(app).map((id) => escapar(COMPLICACOES_DE_IDADE.find((c) => c.id === id)?.nome ?? id)).join(", ")}` : ""}${app.idade.niveis_extras ? ` · +${app.idade.niveis_extras} nível(is) depois de criar` : ""}`) : ""}
				${complicacaoEscolhida(app) ? linha("Complicação", `${escapar(complicacaoEscolhida(app).nome)} (poder extra: ${lista(app.estado.poderComplicacao).map((u) => escapar(app.nomeDe(u))).join(", ")})`) : ""}
				${linha("Divindade",app.divindade ? `${escapar(app.divindade.nome)} (${lista(app.estado.poderConcedido).map((u) => escapar(app.nomeDe(u))).join(", ")})` : app.estado.divindade === "panteao" ? "Panteão" : app.estado.divindade === "bem" ? "O bem" : "Nenhuma")}
				${linha("Perícias treinadas", pericias)}
				${app.classe?.magias ? linha("Magias", lista(app.estado.magias).map((u) => escapar(app.nomeDe(u))).join(", ")) : ""}
				${linha("Dinheiro", `T$ ${Number(app.estado.dinheiro) || 0}`)}
			</table>`;
	},
	erro(app) {
		return app.estado.nome?.trim() ? null : "Dê um nome ao personagem.";
	}
};
