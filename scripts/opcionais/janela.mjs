import { CONVERSOES, rolarMetodo, todosOsMetodos } from "./atributos.mjs";
import { PADRAO, gravarOpcoes, opcoes } from "./config.mjs";

const esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));

/** Regras cujos painéis estão no módulo Tormenta20 — Painéis do Mestre. Sem ele ativo, a janela não as mostra (o valor gravado fica). */
const DO_MESTRE = new Set(["objetivos", "papeis", "culinaria", "exploracao", "dominios", "batalhas"]);
const mestreAtivo = () => Boolean(game.modules.get("tormenta20-mestre")?.active);
// O aviso só aparece para quem tem o módulo instalado e desligado. Quem não tem nem fica sabendo dessas regras (o módulo
// ainda não é público).
const AVISO_MESTRE = (quais) => !game.modules.get("tormenta20-mestre") ? "" :
	`<p class="t20c-aviso">${quais} estão no módulo <strong>Tormenta20 — Painéis do Mestre</strong>. Ative-o no mundo para ligar essas regras.</p>`;

/** Regras de liga/desliga, por aba: [chave, nome, o que faz]. */
export const REGRAS = {
	personagem: [
		["devocoesAbertas", "Devoções Abertas (HdA p. 281)", "Qualquer personagem pode ser devoto de qualquer divindade, sem olhar raça ou classe. Desligada, os assistentes só deixam ser devoto quem está na lista de devotos do deus (humanos, clérigos e frades escolhem qualquer um)."],
		["panteaoGuerraArtoniana", "Panteão da Guerra Artoniana (GA p. 11)", "Para campanhas na época da Guerra Artoniana: os assistentes oferecem Keenn, Ragnar e Tauron (com os poderes exclusivos do livro) no lugar de Aharadak, Arsenal e Thwor, que ainda não tinham ascendido. Desligada, vale o panteão de 1420."],
		["complicacoes", "Complicações (HdA p. 282)", "Na criação, o jogador pode pegar uma complicação (geral ou da classe do 1º nível) e ganha um poder geral a mais. Complicações de classe só valem enquanto pelo menos metade dos níveis for nessa classe; as comportamentais (†) tiram todos os PM quando violadas."],
		["idades", "Idades Variadas (HdA p. 288)", "Na criação, escolha a faixa de idade: muda atributos e dá vantagens e desvantagens."],
		["objetivos", "Objetivos Heroicos (HdA p. 292)", "Cada personagem escolhe um objetivo; o mestre marca quando ele avança e o módulo entrega a recompensa."],
		["papeis", "Papéis no Grupo (HdA p. 294)", "Cada personagem escolhe um papel no grupo e recebe o benefício dele."]
	],
	combate: [
		["criticos", "Efeitos Críticos (HdA p. 298)", "Acerto crítico ganha um cartão com o botão de rolar localização e severidade (Tabelas 4-3 e 4-4). O resultado tem o botão de aplicar no alvo: condições, ferimentos (complicações leves, graves ou permanentes) e morte. Ferimento leve some sozinho quando o personagem recupera o dobro do nível em PV."],
		["ataquesMirados", "Ataques Mirados (HdA p. 297)", "O diálogo do ataque ganha as opções de mirar (–5 perna, braço ou tronco; –10 cabeça). O cartão traz o efeito da parte mirada para aplicar se o ataque acertou."],
		["falhasCriticas", "Falhas Críticas (HdA p. 302)", "1 natural no ataque ganha o botão da Tabela 4-6 (d100), com o efeito aplicável em quem atacou."],
		["falhasPrimeiroAtaque", "Mais ataques, mais azar (HdA p. 302)", "Variante das falhas críticas: só o primeiro ataque de cada personagem por rodada pode virar falha crítica."],
		["morteAlternativa", "Morte Alternativa (HdA p. 300)", "Personagens dos jogadores não têm PV negativos: com 0 PV ficam inconscientes e moribundos. No início do turno, e ao sofrer dano moribundo, o módulo rola o teste de morte (Constituição, CD que sobe na cena) e aplica a Tabela 4-5."],
		{ chave: "lesoes", nome: "Lesões (HdA p. 301)", dica: "Lesões: chegar a 0 PV dá –2 cumulativo em perícias, que sai com descanso (uma por noite, duas com cuidados prolongados). Ferimento Permanente: no lugar da lesão, –1 permanente num atributo (1d6). Com Morte Alternativa, vale para o resultado de lesão da tabela.", opcoes: [["nenhuma", "Desligada"], ["lesoes", "Lesões"], ["ferimentos", "Ferimentos permanentes"]] },
		["desafiandoMorte", "Desafiando a Morte (HdA p. 301)", "Ninguém morre: no limite de PV negativos, o personagem fica fora de jogo até a próxima cena. Com a regra, a ficha ganha o botão \"Desafiar a morte\" durante o combate: +2 no limite de PM e 2d6 PM temporários por patamar até o fim da cena, mas aí a morte é de verdade."],
		["desafiandoCruel", "Desafiando a Morte: opção cruel", "Quem chega ao limite de PV negativos perde 1 ponto permanente num atributo (1d6)."],
		["maisArmasAgeis", "Mais Armas Ágeis (HdA p. 304)", "Bordão, lança e azagaia (empunhada corpo a corpo) contam como armas ágeis para Acuidade com Arma."],
		["rdCombinada", "RD Combinada (HdA p. 304)", "A redução de dano de armadura e escudo (adamante, gelo eterno) se soma. Desligada, vale só a maior."],
		["coberturaLeve", "Cobertura Leve e Efeitos (HdA p. 298)", "A condição de cobertura leve também dá +5 em Reflexos."],
		{ sistema: "lightFinesseWeapons", nome: "Armas Leves e Ágeis (HdA p. 297)", dica: "Destreza no lugar de Força no ataque e no dano com armas leves, ágeis e de arremesso, sem precisar de Acuidade com Arma. É a opção do sistema." },
		{ sistema: "lancinatingVersion", ligado: "revised", desligado: "default", nome: "Lancinante Revisado (HdA p. 304)", dica: "No crítico, o bônus de dano da Dilacerante também é multiplicado. É a opção do sistema." },
		{ sistema: "progressiveDefense", nome: "Defesa Épica (HdA p. 298)", dica: "+1 na Defesa a cada nível par. É a opção do sistema e pede recarregar o mundo." }
	],
	aventura: [
		["culinaria", "Culinária Avançada (HdA p. 305)", "Ingredientes, pratos e banquetes: o cozinheiro prepara pelo módulo e os efeitos entram na ficha de quem come."],
		["exploracao", "Exploração de Masmorras (HdA p. 310)", "Painel do mestre com o tempo na masmorra, luz, encontros e as rolagens da exploração."],
		["dominios", "Domínios (HdA p. 314)", "Ficha de domínio (construções, tropas, tesouro) e o turno de domínio com as rolagens e eventos."],
		["batalhas", "Batalhas em Massa (Guerra Artoniana p. 370)", "Painel do mestre para batalhas entre exércitos: tamanho e modificadores de Guerra, terreno e motivação, evento dos heróis por posição, bônus pelo dano e o teste dos generais até os pontos de vitória decidirem (botão Batalha na aba de atores)."]
	]
};

const ABAS = [
	["atributos", "Atributos", "fa-dice"],
	["personagem", "Personagem", "fa-user"],
	["combate", "Combate", "fa-swords"],
	["aventura", "Aventura", "fa-dungeon"]
];
/** A aba Aventura só tem regras do módulo dos painéis: sem ele instalado, ela some. */
const abasVisiveis = () => ABAS.filter(([id]) => id !== "aventura" || game.modules.get("tormenta20-mestre"));

/** Janela das regras opcionais do Heróis de Arton (Configurações → Tormenta20 — Correções → Regras opcionais). */
export class JanelaOpcionais extends foundry.applications.api.ApplicationV2 {
	static DEFAULT_OPTIONS = {
		id: "t20c-opcionais",
		classes: ["t20c-assistente", "t20c-opcionais"],
		window: { title: "Regras opcionais (Heróis de Arton)", icon: "fa-solid fa-book-open", resizable: true },
		position: { width: 760, height: 640 }
	};

	aba = "atributos";
	#rascunho = null;

	get valores() {
		this.#rascunho ??= opcoes();
		return this.#rascunho;
	}

	async _renderHTML() {
		const v = this.valores;
		if (!abasVisiveis().some(([id]) => id === this.aba)) this.aba = "atributos";
		const raiz = document.createElement("div");
		raiz.className = "t20c-assistente-raiz";
		raiz.innerHTML = `<nav class="t20c-passos">${abasVisiveis().map(([id, nome, icone]) => `<a data-aba="${id}" class="${this.aba === id ? "atual" : ""}"><span class="num"><i class="fa-solid ${icone}"></i></span><span>${nome}</span></a>`).join("")}</nav>
			<section class="t20c-passo">
				<header class="t20c-passo-cabecalho"><h2>${ABAS.find(([id]) => id === this.aba)[1]}</h2><p class="t20c-dica">Regras do capítulo 4 do Heróis de Arton. Todas são opcionais: combine com o grupo antes de ligar. Valem na hora, sem recarregar.</p></header>
				<div class="t20c-corpo">${this.aba === "atributos" ? this.#atributos(v) : this.#regras(v, REGRAS[this.aba])}</div>
				<footer class="t20c-rodape"><span class="t20c-erro"></span>
					<button type="button" data-padrao><i class="fa-solid fa-rotate-left"></i> Padrão</button>
					<button type="button" data-salvar class="t20c-principal"><i class="fa-solid fa-floppy-disk"></i> Salvar</button>
				</footer>
			</section>`;
		return raiz;
	}

	_replaceHTML(resultado, conteudo) {
		conteudo.replaceChildren(resultado);
		conteudo.querySelectorAll("[data-aba]").forEach((a) => a.addEventListener("click", () => {
			this.#ler(conteudo);
			this.aba = a.dataset.aba;
			this.render();
		}));
		conteudo.querySelector("[data-salvar]")?.addEventListener("click", () => this.#salvar(conteudo));
		conteudo.querySelector("[data-padrao]")?.addEventListener("click", () => {
			this.#rascunho = foundry.utils.deepClone(PADRAO);
			this._racasAbertas = false;
			this.render();
		});
		conteudo.querySelector("[data-testar]")?.addEventListener("click", () => this.#testar(conteudo));
		conteudo.querySelector("[data-mesa]")?.addEventListener("click", async () => {
			game.modules.get("tormenta20-mestre")?.api?.abrirMesa?.();
		});
	}

	#regras(v, lista) {
		const html = lista
			.filter((r) => mestreAtivo() || !DO_MESTRE.has(Array.isArray(r) ? r[0] : r.chave))
			.map((r) => {
				if (Array.isArray(r)) {
					const [chave, nome, dica] = r;
					return `<label class="t20c-check t20c-regra"><input type="checkbox" name="${chave}" ${v[chave] ? "checked" : ""}><span><strong>${esc(nome)}</strong><br><small>${esc(dica)}</small></span></label>`;
				}
				if (r.sistema) {
					const atual = this.#sistema[r.sistema] ?? game.settings.get("tormenta20", r.sistema);
					const ligado = r.ligado !== undefined ? atual === r.ligado : Boolean(atual);
					return `<label class="t20c-check t20c-regra"><input type="checkbox" name="sistema:${r.sistema}" ${ligado ? "checked" : ""}><span><strong>${esc(r.nome)}</strong><br><small>${esc(r.dica)}</small></span></label>`;
				}
				return `<div class="t20c-check t20c-regra"><select name="${r.chave}" style="width:auto">${r.opcoes.map(([k, n]) => `<option value="${k}" ${String(v[r.chave]) === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select><span><strong>${esc(r.nome)}</strong><br><small>${esc(r.dica)}</small></span></div>`;
			})
			.join("");
		const extra = {
			personagem: mestreAtivo()
				? `<p><button type="button" data-mesa style="width:auto"><i class="fa-solid fa-people-group"></i> Abrir a mesa (objetivos e papéis)</button> <small class="t20c-mudo">Também na aba de atores, com uma das duas regras ligada.</small></p>`
				: AVISO_MESTRE("Objetivos Heroicos e Papéis no Grupo"),
			aventura: mestreAtivo() ? "" : AVISO_MESTRE("Culinária Avançada, Exploração de Masmorras, Domínios e Batalhas em Massa"),
			combate: `<h3>Regras de mesa (sem automação)</h3><p class="t20c-mudo">Ações Rápidas e Movimento Intercalado (p. 296), Ataques de Oportunidade (p. 296), Posicionamento (p. 303), Saque Rápido Limitado (p. 304), Escalando Criaturas (p. 299) e Batalhas contra Chefes (p. 300) dependem de como a mesa joga: combine com o grupo.</p>`
		}[this.aba] ?? "";
		return html + extra;
	}

	/** Opções do sistema mexidas nesta janela (gravadas no Salvar). */
	#sistema = {};

	#atributos(v) {
		const a = v.atributos;
		const p = a.personalizada;
		const metodos = todosOsMetodos(a);
		const marcados = new Set(a.metodos);
		const racasAbertas = this._racasAbertas ?? game.settings.get("tormenta20", "openRaces");
		return `<p><strong>Métodos que o criador oferece</strong> (o primeiro marcado é o padrão):</p>
			${Object.values(metodos)
				.map((m) => `<label class="t20c-check t20c-regra"><input type="checkbox" name="metodo:${m.id}" ${marcados.has(m.id) ? "checked" : ""}><span><strong>${esc(m.nome)}</strong> <small class="t20c-mudo">${esc(m.fonte)}</small><br><small>${esc(m.descricao)}</small></span></label>`)
				.join("")}
			<div class="t20c-detalhe">
				<div class="t20c-linha">
					<label class="t20c-num">Pontos para distribuir <input type="number" min="0" max="40" name="atributos.pontos" value="${Number(a.pontos)}"></label>
					<label class="t20c-num">Rolar de novo <select name="atributos.rerrolagens">${[[-1, "sem limite"], [0, "nenhuma vez"], [1, "1 vez"], [2, "2 vezes"], [3, "3 vezes"]].map(([n, t]) => `<option value="${n}" ${Number(a.rerrolagens) === n ? "selected" : ""}>${t}</option>`).join("")}</select></label>
					<label class="t20c-check"><input type="checkbox" name="atributos.classicaEmOrdem" ${a.classicaEmOrdem ? "checked" : ""}> Clássica na ordem dos atributos</label>
				</div>
				<p class="t20c-mudo">Pontos Variados: 5 para campanhas pé no chão, 15 para épicas (o livro básico usa 10). O limite de rolagens vale por ficha, mesmo fechando o assistente; o mestre rola quantas quiser.</p>
			</div>
			<h3>Rolagem da mesa</h3>
			<div class="t20c-detalhe">
				<div class="t20c-linha">
					<label class="t20c-num">Nome <input type="text" name="personalizada.nome" value="${esc(p.nome)}" style="width:160px"></label>
					<label class="t20c-num">Fórmula <input type="text" name="personalizada.formula" value="${esc(p.formula)}" style="width:110px"></label>
					<label class="t20c-num">Rolagens <input type="number" min="6" max="20" name="personalizada.quantidade" value="${Number(p.quantidade)}"></label>
					<label class="t20c-num">Fica com <input type="number" min="6" max="20" name="personalizada.manter" value="${Number(p.manter)}"></label>
				</div>
				<div class="t20c-linha">
					<label class="t20c-num">Conversão <select name="personalizada.conversao">${Object.entries(CONVERSOES).map(([k, c]) => `<option value="${k}" ${p.conversao === k ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
					<label class="t20c-num">Soma mínima <input type="number" name="personalizada.minimoSoma" value="${esc(p.minimoSoma)}" placeholder="—"></label>
					<label class="t20c-check"><input type="checkbox" name="personalizada.emOrdem" ${p.emOrdem ? "checked" : ""}> Na ordem dos atributos</label>
				</div>
				<div class="t20c-linha">
					<label class="t20c-num">Ou valores fixos <input type="text" name="personalizada.valoresFixos" value="${esc(p.valoresFixos)}" placeholder="ex.: 4, 2, 1, 1, 0, -1" style="width:200px"></label>
					<button type="button" data-testar style="width:auto"><i class="fa-solid fa-dice"></i> Testar</button>
				</div>
				<p class="t20c-mudo">Fórmula do Foundry: 4d6kh3 (4d6 sem o menor), 2d6+6, 1d20… "Rolagens" e "Fica com": role 8 e fique com os 6 maiores, ou fique com 7 e o jogador escolhe seis. Soma mínima: se os atributos somarem menos, rola de novo o menor (o livro básico usa 6). Valores fixos substituem a rolagem.</p>
				<p class="t20c-teste"></p>
			</div>
			<h3>Raças</h3>
			<label class="t20c-check t20c-regra"><input type="checkbox" name="racasAbertas" ${racasAbertas ? "checked" : ""}><span><strong>Raças Abertas (HdA p. 281)</strong><br><small>Os modificadores de atributo da raça vão em qualquer atributo, um por atributo. É a mesma opção "Raças Abertas" do sistema.</small></span></label>`;
	}

	/** Lê o que está na tela para o rascunho (trocar de aba não perde o que foi marcado). */
	#ler(conteudo) {
		const v = this.valores;
		const campos = conteudo.querySelectorAll("input[name], select[name]");
		if (!campos.length) return;
		const metodos = [];
		let temMetodo = false;
		for (const el of campos) {
			const nome = el.name;
			const valor = el.type === "checkbox" ? el.checked : el.value;
			if (nome.startsWith("metodo:")) {
				temMetodo = true;
				if (valor) metodos.push(nome.slice(7));
			} else if (nome === "racasAbertas") this._racasAbertas = valor;
			else if (nome.startsWith("sistema:")) {
				const chave = nome.slice(8);
				const r = REGRAS.combate.find((x) => x.sistema === chave);
				this.#sistema[chave] = r?.ligado !== undefined ? (valor ? r.ligado : r.desligado) : valor;
			}
			else if (nome.startsWith("personalizada.")) {
				const k = nome.slice(14);
				v.atributos.personalizada[k] = ["quantidade", "manter"].includes(k) ? Number(valor) || 6 : valor;
			} else if (nome.startsWith("atributos.")) {
				const k = nome.slice(10);
				v.atributos[k] = typeof valor === "boolean" ? valor : Number(valor);
			} else v[nome] = valor;
		}
		if (temMetodo) {
			// Mantém a ordem antiga dos que continuam marcados; os novos entram no fim.
			const antigos = (v.atributos.metodos ?? []).filter((k) => metodos.includes(k));
			v.atributos.metodos = [...antigos, ...metodos.filter((k) => !antigos.includes(k))];
		}
	}

	async #testar(conteudo) {
		this.#ler(conteudo);
		const m = todosOsMetodos(this.valores.atributos).personalizada;
		const saida = conteudo.querySelector(".t20c-teste");
		if (m.tipo === "fixos") return (saida.textContent = `Valores fixos: ${m.valores.join(", ")}`);
		const r = await rolarMetodo(m);
		saida.textContent = `${m.descricao}: ${r.rolagens.join(", ")} → ${r.valores.map((x) => (x > 0 ? `+${x}` : x)).join(", ")}${r.descartados.length ? ` (descartou ${r.descartados.join(", ")})` : ""}`;
	}

	async #salvar(conteudo) {
		this.#ler(conteudo);
		const v = this.valores;
		if (!v.atributos.metodos.length) {
			conteudo.querySelector(".t20c-erro").textContent = "Marque pelo menos um método de atributos.";
			return;
		}
		await gravarOpcoes(v);
		if (this._racasAbertas !== undefined && this._racasAbertas !== game.settings.get("tormenta20", "openRaces")) await game.settings.set("tormenta20", "openRaces", this._racasAbertas);
		let recarregar = false;
		for (const [chave, valor] of Object.entries(this.#sistema)) {
			if (game.settings.get("tormenta20", chave) === valor) continue;
			await game.settings.set("tormenta20", chave, valor);
			if (chave === "progressiveDefense") recarregar = true;
		}
		if (recarregar) ui.notifications.warn("Defesa Épica muda depois de recarregar o mundo (F5).", { permanent: true });
		ui.notifications.info("Regras opcionais salvas.");
		this.close();
	}
}
