import { MODULE_ID } from "../constants.mjs";
import { conteudo } from "../criador/fontes.mjs";
import { warn } from "../util.mjs";

/**
 * Distinções (Heróis de Arton p. 102–105; Deuses de Arton p. 66–69): a admissão é narrativa e o mestre decide; a marca
 * vem sozinha na admissão; os poderes da distinção são escolhidos como poderes gerais, só a partir do patamar veterano
 * (5º nível). Antes, o subir de nível escondia os poderes de distinção de todo mundo e ninguém recebia a marca.
 * Agora o mestre marca na ficha (botão "Distinções") em quais o personagem foi admitido: a marca entra na ficha, e o
 * subir de nível oferece os poderes dessas distinções junto com os gerais a partir do 5º nível.
 */
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const escapar = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const ehMarca = (p) => /\(marca\)/i.test(p?.name ?? "");

/** Distinções dos compêndios: nome (subtipo) → { marca, poderes }. */
export async function distincoes() {
	const { poderes } = await conteudo();
	const mapa = new Map();
	for (const p of poderes.filter((x) => x.system?.tipo === "distincao" && x.system?.subtipo)) {
		const nome = String(p.system.subtipo).trim();
		const d = mapa.get(slug(nome)) ?? { nome, marca: null, poderes: [] };
		if (ehMarca(p)) d.marca = p;
		else d.poderes.push(p);
		mapa.set(slug(nome), d);
	}
	return mapa;
}

export const admitidas = (actor) => actor?.getFlag(MODULE_ID, "distincoes") ?? [];

/** Poderes das distinções em que o personagem foi admitido (para a lista do subir de nível; vazio antes do 5º nível). */
export function poderesDeDistincao(c, actor, nivel) {
	if ((Number(nivel) || 0) < 5) return [];
	const minhas = new Set(admitidas(actor).map(slug));
	if (!minhas.size) return [];
	return c.poderes.filter((p) => p.system?.tipo === "distincao" && minhas.has(slug(p.system?.subtipo)) && !ehMarca(p)).sort((a, b) => a.name.localeCompare(b.name));
}

async function janela(actor) {
	const mapa = await distincoes();
	if (!mapa.size) return ui.notifications.warn("Distinções: nenhuma nos compêndios (o módulo Suplementos de Arton está ativo?).");
	const atuais = new Set(admitidas(actor).map(slug));
	const linhas = [...mapa.values()]
		.sort((a, b) => a.nome.localeCompare(b.nome))
		.map((d) => `<label class="t20c-check"><input type="checkbox" name="d" value="${escapar(d.nome)}" ${atuais.has(slug(d.nome)) ? "checked" : ""}> ${escapar(d.nome)} <small class="t20c-mudo">${d.poderes.length} ${d.poderes.length === 1 ? "poder" : "poderes"}${d.marca ? "" : " · sem marca no compêndio"}</small></label>`)
		.join("");
	const nivel = Number(actor.system?.attributes?.nivel?.value) || 1;
	const r = await foundry.applications.api.DialogV2.wait({
		window: { title: `Distinções: ${actor.name}`, icon: "fa-solid fa-award" },
		classes: ["t20c-assistente", "t20c-dialogo", "t20c-apagar-classe", "t20c-distincoes"],
		position: { width: 600 },
		content: `<p>Marque as distinções em que ${escapar(actor.name)} foi admitido (decisão do mestre, sempre em jogo). A marca entra na ficha; os poderes aparecem no subir de nível como poderes gerais a partir do 5º nível${nivel < 5 ? ` (agora: ${nivel}º)` : ""}.</p><div class="t20c-busca"><i class="fa-solid fa-magnifying-glass"></i><input type="search" data-busca placeholder="Buscar distinção"></div><div class="t20c-apagar-lista">${linhas}</div>`,
		buttons: [
			{ action: "ok", label: "Salvar", icon: "fa-solid fa-check", class: "t20c-principal", default: true, callback: (event, botao) => [...botao.form.querySelectorAll("input[name=d]:checked")].map((i) => i.value) },
			{ action: "cancelar", label: "Cancelar", icon: "fa-solid fa-xmark" }
		],
		rejectClose: false,
		render: (_event, dialogo) => {
			const campo = dialogo.element.querySelector("[data-busca]");
			if (!campo) return;
			campo.addEventListener("keydown", (ev) => { if (ev.key === "Enter") ev.preventDefault(); });
			campo.addEventListener("input", () => {
				const q = slug(campo.value);
				for (const l of dialogo.element.querySelectorAll(".t20c-apagar-lista label")) l.classList.toggle("t20c-oculto", !!q && !slug(l.textContent).includes(q));
			});
		}
	});
	if (!Array.isArray(r)) return;
	await salvar(actor, r, mapa);
}

/** Grava as admissões, põe a marca das novas e tira a marca que este módulo pôs nas que saíram. */
export async function salvar(actor, nomes, mapa = null) {
	mapa ??= await distincoes();
	const antes = new Set(admitidas(actor).map(slug));
	const depois = new Set(nomes.map(slug));
	await actor.setFlag(MODULE_ID, "distincoes", nomes);
	const criar = [];
	for (const n of depois) {
		if (antes.has(n)) continue;
		const marca = mapa.get(n)?.marca;
		if (!marca || actor.items.some((i) => slug(i.name) === slug(marca.name))) continue;
		const doc = await fromUuid(marca.uuid);
		if (!doc) continue;
		const dados = game.items.fromCompendium(doc);
		foundry.utils.setProperty(dados, `flags.${MODULE_ID}.marcaDe`, mapa.get(n).nome);
		criar.push(dados);
	}
	if (criar.length) await actor.createEmbeddedDocuments("Item", criar);
	const tirar = actor.items.filter((i) => i.getFlag(MODULE_ID, "marcaDe") && !depois.has(slug(i.getFlag(MODULE_ID, "marcaDe")))).map((i) => i.id);
	if (tirar.length) await actor.deleteEmbeddedDocuments("Item", tirar);
	const novas = nomes.filter((n) => !antes.has(slug(n)));
	if (novas.length) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p><strong>${escapar(actor.name)}</strong> foi admitido: ${escapar(novas.join(", "))}.</p>` });
}

export default {
	id: "distincoes",
	name: "Distinções: admissão e poderes",
	hint: "Botão \"Distinções\" na ficha (só o mestre): marque em quais distinções o personagem foi admitido. A marca entra na ficha e o subir de nível passa a oferecer os poderes dessas distinções como poderes gerais a partir do 5º nível (HdA p. 104).",
	init() {
		const mostrar = (actor) => game.user.isGM && actor?.type === "character";
		const abrir = (actor) => janela(actor).catch((error) => warn("Falha na janela de distinções.", error));
		Hooks.on("getActorSheetHeaderButtons", (app, botoes) => {
			const actor = app.document ?? app.actor;
			if (mostrar(actor)) botoes.unshift({ label: "Distinções", class: "t20c-distincoes", icon: "fa-solid fa-award", onclick: () => abrir(actor) });
		});
		Hooks.on("getHeaderControlsActorSheetV2", (app, controles) => {
			if (mostrar(app.document)) controles.unshift({ label: "Distinções", icon: "fa-solid fa-award", action: "t20cDistincoes", onClick: () => abrir(app.document) });
		});
		const modulo = game.modules.get(MODULE_ID);
		modulo.api = { ...(modulo.api ?? {}), distincoes: { abrir, salvar, distincoes } };
	}
};
