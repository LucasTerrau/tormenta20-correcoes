import { LEGACY_USE_TYPES, MODULE_ID } from "./constants.mjs";

/**
 * O fork do sistema (Desenvolvimento/tormenta20-sistema) avisa no system.json, em flags.tormenta20Fork.resolve, o
 * que já resolve: ids de correções inteiras ou partes (ex.: "custoUnico"). No sistema oficial a lista não existe.
 */
export function sistemaResolve(chave) {
	const lista = game.system?.flags?.tormenta20Fork?.resolve;
	return Array.isArray(lista) && lista.includes(chave);
}

export function log(...args) {
	console.log(`${MODULE_ID} |`, ...args);
}

/**
 * Opções de criação de mensagem com o modo do chat de quem cria (público, só o mestre, às cegas…), como o
 * Roll#toMessage já faz. Sem isso, ChatMessage.create sai sempre público: o mestre rolava o teste do NPC em
 * modo privado e a mensagem seguinte do módulo (perda de vida, cura, resumo) mostrava os números a todos.
 */
export function modoDoChat() {
	try {
		return { messageMode: game.settings.get("core", "messageMode") };
	} catch {
		return {};
	}
}

/**
 * Condição criada pelo módulo (camuflagem, cobertura leve, montado), no formato das do sistema. O sistema monta as
 * suas a partir do compêndio de condições, com link e uuid; sem link, o cartão de um item cujo texto citasse a
 * condição quebrava ao montar o "@STATUS[...]" ("Cannot read properties of null (reading 'dataset')"), e o botão de
 * aplicar procurava um documento que não existe. Aqui a condição ganha um link, e o botão dela aplica a condição
 * direto nos tokens selecionados.
 */
let enriquecedorAjustado = false;
export function registrarCondicao(id, dados) {
	if (!CONFIG.statusEffects || CONFIG.statusEffects[id]) return;
	const nome = foundry.utils.escapeHTML?.(dados.name) ?? dados.name;
	const link = `<a class="content-link t20c-condicao" data-t20c-condicao="${id}"><i class="fa-solid fa-circle-dot" inert></i>${nome}</a>`;
	// A duração vai também no nível de cima: é dali que o Foundry monta o efeito pelo HUD do token (só no _source, a
	// Cobertura leve e a Camuflagem ligadas pelo HUD nunca terminavam no fim da cena).
	const duracao = dados.duration ?? (dados._source?.duration ? foundry.utils.deepClone(dados._source.duration) : undefined);
	CONFIG.statusEffects[id] = { id, category: "", description: "", ...dados, ...(duracao ? { duration: duracao } : {}), link };
	ajustarBotaoDeCondicao();
}

function ajustarBotaoDeCondicao() {
	if (enriquecedorAjustado) return;
	const lista = CONFIG.TextEditor?.enrichers;
	const i = lista?.findIndex?.((e) => e.id === "applyEffect") ?? -1;
	if (i < 0) return;
	enriquecedorAjustado = true;
	const original = lista[i];
	lista[i] = {
		...original,
		onRender: async (element) => {
			const botao = element.querySelector?.(".apply-effect");
			const id = botao?.dataset.identifier;
			const status = id ? CONFIG.statusEffects?.[id] : null;
			if (!botao || !status || status.uuid) return original.onRender?.(element);
			botao.addEventListener("click", async () => {
				const tokens = canvas?.tokens?.controlled ?? [];
				if (!tokens.length) return ui.notifications.error(game.i18n.localize("T20.SelectToken"));
				for (const token of tokens) await token.actor?.toggleStatusEffect(id, { active: true });
			});
		}
	};
}

export function warn(...args) {
	console.warn(`${MODULE_ID} |`, ...args);
}

/**
 * Rolagem extra do módulo no cartão que não é dano (d10 da chance de falha, d100 da Fortificação): o sistema marca como
 * dano toda rolagem que não seja d20 e põe nela os botões "Aplicar Dano"; um clique aplicava de 1 a 10 de dano.
 * Tira a marca e os botões das rolagens cujo título começa com `prefixo`.
 */
export function semBotaoDeDano(prefixo) {
	Hooks.on("renderChatMessageHTML", (message, html) => {
		for (const el of html.querySelectorAll?.(".roll[data-roll-title]") ?? []) {
			if (!el.dataset.rollTitle.startsWith(prefixo)) continue;
			el.classList.remove("roll--dano");
			el.querySelectorAll(".dice-btn").forEach((b) => b.remove());
		}
	});
}

/** Ações em andamento neste cliente (clique duplo num botão do chat roda uma vez só). */
const travas = new Set();

/**
 * Roda `fn` se nada com a mesma chave estiver rodando neste cliente; senão não faz nada. Junto com gravar a marca de
 * "usado" antes de aplicar o efeito, impede que um clique duplo dê o bônus, a XP ou o teste duas vezes.
 */
export async function travado(chave, fn) {
	if (travas.has(chave)) return undefined;
	travas.add(chave);
	try {
		return await fn();
	} finally {
		travas.delete(chave);
	}
}

const filas = new Map();

/**
 * Roda `fn` depois do que já estiver na fila com a mesma chave (sem descartar): dois pedidos seguidos para o mesmo
 * cartão (o jogador clica em dois benefícios) rodam um depois do outro, e o segundo já vê o que o primeiro gravou.
 */
export function naFila(chave, fn) {
	const anterior = filas.get(chave) ?? Promise.resolve();
	const atual = anterior.catch(() => {}).then(fn);
	filas.set(chave, atual);
	atual.finally(() => {
		if (filas.get(chave) === atual) filas.delete(chave);
	}).catch(() => {});
	return atual;
}

const CANAL = `module.${MODULE_ID}`;
const pedidos = new Map();
let ouvindo = false;

/**
 * O que o mestre ativo faz quando um jogador pede pelo socket (gravar num cartão do mestre, que o jogador não pode
 * alterar). `fn(dados, usuario)` roda só no mestre ativo; `usuario` é quem pediu.
 */
export function aoPedido(tipo, fn) {
	pedidos.set(tipo, fn);
	if (ouvindo) return;
	ouvindo = true;
	const ouvir = () =>
		game.socket.on(CANAL, (dados) => {
			const tratar = pedidos.get(dados?.tipo);
			if (!tratar || !game.user.isActiveGM) return;
			const usuario = game.users.get(dados.usuario);
			if (!usuario) return;
			Promise.resolve(tratar(dados, usuario)).catch((error) => warn(`Falha ao atender o pedido "${dados.tipo}".`, error));
		});
	if (game.ready) ouvir();
	else Hooks.once("ready", ouvir);
}

/** Pede ao mestre ativo. @returns {boolean} false sem mestre conectado */
export function pedirAoMestre(tipo, dados = {}) {
	if (!game.users.activeGM) return false;
	game.socket.emit(CANAL, { ...dados, tipo, usuario: game.user.id });
	return true;
}

/** Correções que embrulham o mesmo método, na ordem de registro. */
const cadeias = new Map();

/**
 * Embrulha um método do sistema. O libWrapper aceita um só wrapper por método e por módulo,
 * então cada método recebe um wrapper "MIXED" que chama as correções em cadeia: cada uma recebe
 * `wrapped` (a próxima da cadeia) e pode deixar de chamá-la para interromper.
 * @param {string} target  Caminho do método, ex.: "CONFIG.Item.documentClass.prototype.roll"
 * @param {Function} fn    function (wrapped, ...args), com `this` do método original
 */
export function wrap(target, fn) {
	let cadeia = cadeias.get(target);
	if (!cadeia) {
		cadeia = [];
		// Só guarda a cadeia depois que o libWrapper aceitou: se recusar, o próximo wrap do mesmo alvo tenta de novo.
		libWrapper.register(
			MODULE_ID,
			target,
			function (wrapped, ...args) {
				const self = this;
				const passo = (i) => (...a) => (i < cadeia.length ? cadeia[i].call(self, passo(i + 1), ...a) : wrapped(...a));
				return passo(0)(...args);
			},
			"MIXED"
		);
		cadeias.set(target, cadeia);
	}
	cadeia.push(fn);
}

/** Item que se comporta como magia para aprimoramentos (magia ou pergaminho). */
export function isSpellLike(item) {
	if (item?.documentName !== "Item") return false;
	return item.type === "magia" || (item.type === "consumivel" && item.system?.tipo === "scroll");
}

/**
 * Converte o custo antigo (texto) de um aprimoramento.
 * "" e "Truque" viram null (sem custo / truque); números viram Number.
 */
export function parseLegacyCost(value) {
	if (value === undefined || value === null) return null;
	if (typeof value === "number") return value;
	const text = String(value).trim();
	if (Number.isNumeric(text)) return Number(text);
	return null;
}

export function splitNames(text) {
	if (!text) return [];
	return String(text)
		.replaceAll(",", ";")
		.split(";")
		.map((s) => s.trim())
		.filter(Boolean);
}

/**
 * Lê os flags antigos (v13) de efeito de uso e monta o equivalente em `system.abilityUse`.
 * Segue a mesma lógica da migração 1.6.0 do sistema (migrateEffectsV2).
 * @param {object} flags          flags.tormenta20 do efeito
 * @param {Item|Actor} parent     Documento dono do efeito
 * @param {boolean} isTemporary
 * @returns {{onuse: boolean, abilityUse: object}|null}
 */
export function legacyAbilityUse(flags, parent, isTemporary) {
	if (!flags?.onuse) return null;
	let types = [];
	if (isSpellLike(parent) && !isTemporary) types = ["self"];
	else types = LEGACY_USE_TYPES.filter((key) => flags[key]);
	return {
		onuse: true,
		abilityUse: {
			aumenta: Boolean(flags.aumenta),
			custo: parseLegacyCost(flags.custo),
			names: splitNames(flags.items),
			types
		}
	};
}
