import { MODULE_ID } from "../constants.mjs";

/**
 * Bug (sistema 1.6.5): num mundo criado do zero, o compêndio de condições do mundo (world.statuses) nasce vazio. No
 * "ready", o sistema copia para ele os efeitos da pasta "69zW3EVSgASXTmsp" de tormenta20.efeitos, mas o compêndio da
 * 1.6.5 guarda as 38 condições na pasta "STATUSEFFECTS000" (a 1.6.7 já procura essa). Sem condições, CONFIG.statusEffects
 * fica vazio: nada aplica caído, atordoado, lento etc., e o próprio sistema quebra ao procurar "inconsciente".
 * Mundos criados antes não são afetados: o compêndio deles já foi preenchido.
 * Correção: o mestre, ao entrar, espera o sistema tentar; se o compêndio do mundo ficou vazio, copia as condições de
 * tormenta20.efeitos (pelo id de condição, não pela pasta) e monta CONFIG.statusEffects como o sistema faz, no mesmo
 * objeto, para as correções que esperam por "inconsciente" e acrescentam condições próprias.
 */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function restaurarCondicoes() {
	// O sistema cria o compêndio e troca CONFIG.statusEffects por um objeto (o padrão do Foundry é uma lista) sem esperar.
	let pack;
	for (let i = 0; i < 100; i++) {
		pack = game.packs.get("world.statuses");
		if (pack && CONFIG.statusEffects && !Array.isArray(CONFIG.statusEffects)) break;
		await esperar(100);
	}
	if (!pack || pack.index.size || CONFIG.statusEffects?.inconsciente) return;
	const origem = game.packs.get("tormenta20.efeitos");
	const condicoes = (await origem?.getDocuments())?.filter((d) => d.statuses.size) ?? [];
	if (!condicoes.length) return;

	await pack.configure({ locked: false });
	await ActiveEffect.createDocuments(condicoes.map((d) => d.toObject()), { keepId: true, pack: pack.collection });

	// Mesma montagem do sistema, no objeto que já está em CONFIG.
	const TextEditor = foundry.applications.ux.TextEditor.implementation;
	if (!CONFIG.statusEffects || Array.isArray(CONFIG.statusEffects)) CONFIG.statusEffects = {};
	for (const effect of await pack.getDocuments()) {
		const id = effect.statuses.first();
		if (!id) continue;
		CONFIG.statusEffects[id] = {
			id,
			uuid: effect.uuid,
			name: effect.name,
			img: effect.img,
			link: effect.toAnchor().outerHTML,
			category: effect.system.status?.category,
			description: await TextEditor.enrichHTML(effect.description),
			_source: effect.clone({}, { keepId: false }).toObject()
		};
	}
	if (CONFIG.statusEffects.inconsciente) CONFIG.controlIcons.defeated = CONFIG.statusEffects.inconsciente.img;
	CONFIG.specialStatusEffects.BLIND = "cego";
	CONFIG.specialStatusEffects.DEFEATED = "morto";
	CONFIG.specialStatusEffects.INVISIBLE = "invisivel";
	await pack.configure({ locked: true });
	ui.notifications.info(
		`Tormenta20 — Correções: o mundo estava sem condições (bug do sistema ${game.system.version} em mundo novo). ${condicoes.length} condições copiadas do sistema. Quem já estava conectado precisa recarregar (F5).`,
		{ permanent: true }
	);
	console.log(`${MODULE_ID} | ${condicoes.length} condições copiadas para world.statuses.`);
}

export default {
	id: "condicoesMundoNovo",
	name: "Condições em mundo novo (sistema 1.6.5)",
	hint: "Na 1.6.5, um mundo criado do zero fica sem nenhuma condição (o sistema procura a pasta errada no compêndio). Ao entrar, o mestre copia as condições do sistema para o compêndio do mundo. Mundos antigos não mudam.",
	ready() {
		if (!game.user.isActiveGM || !foundry.utils.isNewerVersion("1.6.7", game.system.version)) return;
		restaurarCondicoes().catch((error) => console.error(`${MODULE_ID} | Falha ao restaurar as condições do mundo`, error));
	}
};
