import { MODULE_ID } from "../constants.mjs";
import { aprimoramentosAplicados, cdDeAtivacao, diaDoMundo, ehEngenhoca, ativacoesHoje, normalizar, periciaDeEngenhoqueiro, pmDosAprimoramentos } from "../magia/regras.mjs";
import { warn, wrap } from "../util.mjs";

/**
 * Engenhocas do inventor (JdA p. 70-71). O sistema tem o tipo de magia "Engenhoca", mas a ativação era a de uma magia
 * comum: cobrava o custo inteiro, sem teste, com o limite de PM do nível.
 * Correção, para magias com o tipo Engenhoca:
 * - ativar não gasta o custo da magia, só os PM dos aprimoramentos (e de poderes como Ativação Rápida);
 * - o cartão traz o teste de Ofício (engenhoqueiro) contra CD 15 + custo da magia, +1 por PM de aprimoramento e +5 por
 *   ativação anterior no mesmo dia (dia do relógio do mundo; o descanso zera). A perícia já leva a penalidade de armadura;
 * - se o teste falhar, a engenhoca enguiça: a próxima ativação pergunta se ela já foi consertada (uma hora de trabalho);
 * - testes de Misticismo da magia simulada usam Ofício (engenhoqueiro), e Forçar a Calibragem tira o seu -5 do teste de
 *   ativação, não das rolagens da magia;
 * - o efeito não é mágico: não guarda CD para o Dissipar Magia (magia-armadura.mjs).
 * O limite dos aprimoramentos (Inteligência) e a CD na janela de uso ficam em dialogo-magia.mjs.
 */

/** Engenhoca no começo do roll do sistema (parte síncrona, até o diálogo): o clone dela sai sem o custo da magia. */
let ATIVANDO = null;

const ehCalibragem = (effect) => normalizar(effect?.parent?.name ?? effect?.name) === "forcar a calibragem";

function prepararClone(copia, original) {
	copia.system.ativacao.custo = 0;
	copia._t20cEngenhoca = true;
	const pericia = periciaDeEngenhoqueiro(original.actor);
	if (pericia) {
		for (const rolagem of copia.system.rolls ?? []) {
			for (const parte of rolagem.parts ?? []) if (Array.isArray(parte) && parte[0] === "mist") parte[0] = pericia;
		}
	}
	// O -5 de Forçar a Calibragem é do teste de ativação; sem isto, o sistema o somava ao ataque ou teste da magia.
	const todos = copia._allApplicableOnUseEffects;
	copia._allApplicableOnUseEffects = function (...args) {
		return todos.apply(this, args).map((effect) => {
			if (!ehCalibragem(effect) || !effect.system.changes.some((c) => c.key === "roll")) return effect;
			try {
				const dados = effect.toObject();
				dados.system.changes = dados.system.changes.filter((c) => c.key !== "roll");
				return new effect.constructor(dados, { parent: effect.parent });
			} catch (error) {
				warn("Falha ao separar o -5 de Forçar a Calibragem.", error);
				return effect;
			}
		});
	};
}

function usar(item, wrapped, args) {
	const ativacao = item.system.ativacao;
	const salvo = ativacao.custo;
	ATIVANDO = item;
	// O sistema lê o custo do item original logo no começo para decidir se cobra PM.
	ativacao.custo = 0;
	try {
		return wrapped(...args);
	} finally {
		ATIVANDO = null;
		ativacao.custo = salvo;
	}
}

async function jaConsertada(item) {
	const sim = await foundry.applications.api.DialogV2.confirm({
		window: { title: `${item.name}: engenhoca enguiçada` },
		content: `<p>${item.name} enguiçou na última ativação e só volta a funcionar depois de consertada, o que leva uma hora de trabalho (JdA p. 71).</p><p>Ela já foi consertada?</p>`,
		yes: { label: "Já consertei" },
		no: { label: "Ainda não" }
	});
	if (sim) await item.unsetFlag(MODULE_ID, "enguicada");
	return Boolean(sim);
}

async function testeDeAtivacao(item, options) {
	const actor = item.actor;
	const original = actor.items.get(item.id);
	if (!original) return;
	const escolhas = aprimoramentosAplicados(item, options);
	const pm = pmDosAprimoramentos(item, escolhas);
	const { cd, texto } = cdDeAtivacao(original, pm);
	const chave = periciaDeEngenhoqueiro(actor);
	if (!chave) {
		ui.notifications.warn(`${actor.name} não tem Ofício (engenhoqueiro) na ficha: role o teste de ativação à mão, CD ${cd}.`);
		return;
	}
	const shiftKey = game.settings.get("tormenta20", "UsageConfig") === "default";
	const teste = await actor.rollPericia(chave, { event: { shiftKey }, message: false });
	if (!teste) return;
	// Ofício (engenhoqueiro) do sistema já tem a penalidade de armadura; um ofício cadastrado à mão, não.
	const pericia = actor.system.pericias?.[chave];
	const armadura = pericia?.pda ? 0 : -Math.abs(Number(actor.system.attributes?.defesa?.pda) || 0);
	const calibragem = escolhas.some((e) => ehCalibragem(e.effect)) ? -5 : 0;
	const total = teste.total + armadura + calibragem;
	const natural = teste.dice?.find((d) => d.faces === 20)?.total;
	const passou = natural === 20 || (natural !== 1 && total >= cd);
	const ajustes = [armadura && `armadura ${armadura}`, calibragem && "Forçar a Calibragem -5"].filter(Boolean);
	const resultado = passou ? "funcionou" : "ENGUIÇOU: sem efeito, e precisa de uma hora de conserto";
	const rotulo = `Ativação: Ofício (engenhoqueiro) contra CD ${cd} (${texto})${ajustes.length ? `, ${ajustes.join(", ")}` : ""}: ${total}, ${resultado}`;
	item.system.rolled ??= {};
	item.system.rolled[rotulo] = teste;
	const atualizacao = { [`flags.${MODULE_ID}.ativacoes`]: { dia: diaDoMundo(), n: ativacoesHoje(original) + 1 } };
	if (!passou) atualizacao[`flags.${MODULE_ID}.enguicada`] = true;
	await original.update(atualizacao);
}

export default {
	id: "engenhocas",
	name: "Engenhocas do inventor",
	hint: "Magia com o tipo Engenhoca: ativar cobra só os aprimoramentos (até a sua Inteligência), e o cartão traz o teste de Ofício (engenhoqueiro) contra CD 15 + custo da magia, +1 por PM de aprimoramento e +5 por ativação no mesmo dia. Se falhar, a engenhoca enguiça até ser consertada. Testes de Misticismo da magia viram Ofício (engenhoqueiro), e o efeito não pode ser dissipado (JdA p. 70-71).",
	init() {
		wrap("CONFIG.Item.documentClass.prototype.clone", function (wrapped, ...args) {
			const copia = wrapped(...args);
			if (ATIVANDO && ATIVANDO === this && copia?.system?.ativacao) {
				try {
					prepararClone(copia, this);
				} catch (error) {
					warn("Falha ao preparar a engenhoca.", error);
				}
			}
			return copia;
		});
		wrap("CONFIG.Item.documentClass.prototype.roll", function (wrapped, ...args) {
			if (!ehEngenhoca(this) || this.actor?.type !== "character" || !this.system?.ativacao) return wrapped(...args);
			if (this.getFlag(MODULE_ID, "enguicada")) return jaConsertada(this).then((ok) => (ok ? usar(this, wrapped, args) : null));
			return usar(this, wrapped, args);
		});
		wrap("CONFIG.Item.documentClass.prototype.displayCard", async function (wrapped, config = {}, ...args) {
			if (this._t20cEngenhoca && this.actor) {
				try {
					await testeDeAtivacao(this, config.options ?? {});
				} catch (error) {
					warn("Falha no teste de ativação da engenhoca.", error);
				}
			}
			return wrapped(config, ...args);
		});
		// Descanso (descanso.mjs): as ativações do dia zeram, e houve tempo de consertar o que enguiçou.
		Hooks.on("t20cDescanso", (actor) => {
			const updates = actor.items
				.filter((i) => ehEngenhoca(i) && (i.getFlag(MODULE_ID, "ativacoes") || i.getFlag(MODULE_ID, "enguicada")))
				.map((i) => ({ _id: i.id, [`flags.${MODULE_ID}.ativacoes`]: null, [`flags.${MODULE_ID}.enguicada`]: false }));
			if (updates.length) actor.updateEmbeddedDocuments("Item", updates).catch((error) => warn("Falha ao zerar as engenhocas no descanso.", error));
		});
	}
};
