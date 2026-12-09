import { opcional } from "./config.mjs";

/**
 * Quem pode ser devoto de um deus (JdA p. 96; Deuses de Arton p. 34): a raça ou a classe precisa estar na lista de
 * devotos. Humanos, meios-elfos, meios-orcs, minauros, moreau e finntroll escolhem qualquer deus; clérigos e frades
 * também. Com Devoções Abertas (HdA p. 281), qualquer um pode.
 */
const sem = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const RACAS_LIVRES = ["humano", "meio-elfo", "meio elfo", "meio-orc", "meio orc", "minauro", "moreau", "finntroll"];
const CLASSES_LIVRES = ["clerigo", "frade"];

/** Nome da raça como aparece nas listas ("Moreau - Herança do Lobo" → moreau; "Nagah (Macho)" → nagah). */
function baseDaRaca(nome) {
	return sem(nome).replace(/\s*\(.*\)\s*$/, "").replace(/\s*-\s*heranca.*$/, "").trim();
}

/** "anões" → "anao", "elfos-do-mar" → "elfo-do-mar": compara singular com singular. */
function singular(t) {
	return sem(t)
		.split(/(\s|-)/)
		.map((p) => (p.length > 3 ? p.replace(/oes$/, "ao").replace(/aes$/, "ao").replace(/ns$/, "m").replace(/s$/, "") : p))
		.join("");
}

/**
 * Panteão da época (Guerra Artoniana p. 11): na época da guerra, Aharadak, Arsenal e Thwor ainda não eram deuses maiores
 * e no lugar deles estavam Keenn, Ragnar e Tauron. Os três antigos só aparecem com a regra opcional; com ela, os três
 * que subiram depois saem da lista.
 * @param {[string, object]} par [chave, entrada de DIVINDADES]
 */
const SUBIRAM_DEPOIS = ["aharadak", "arsenal", "thwor"];
export function daEpoca([chave, deus]) {
	return opcional("panteaoGuerraArtoniana") ? !SUBIRAM_DEPOIS.includes(chave) : deus?.era !== "guerraArtoniana";
}

/**
 * @param {object} deus entrada de DIVINDADES
 * @param {{raca?: string, classes?: string[]}} quem classes = chaves de CLASSES (e as básicas das variantes)
 * @returns {{pode: boolean, motivo: string}}
 */
export function podeSerDevoto(deus, { raca = "", classes = [] } = {}) {
	if (!deus) return { pode: true, motivo: "" };
	if (opcional("devocoesAbertas")) return { pode: true, motivo: "Devoções Abertas" };
	const lista = deus.devotosDdA ?? deus.devotosLista ?? {};
	const r = baseDaRaca(raca);
	if (RACAS_LIVRES.some((x) => r === x || r.startsWith(`${x} `))) return { pode: true, motivo: "raça livre" };
	if (classes.some((c) => CLASSES_LIVRES.includes(c))) return { pode: true, motivo: "classe livre" };
	const racas = lista.racas === "todas" ? null : [lista.racas ?? []].flat();
	const cls = lista.classes === "todas" ? null : [lista.classes ?? []].flat();
	if (!racas || !cls) return { pode: true, motivo: "aceita todos" };
	if (r && racas.some((x) => singular(x) === singular(r))) return { pode: true, motivo: "raça" };
	// Suraggel: aggelus e sulfure contam pela raça-mãe quando a lista diz "suraggel".
	if (["aggelus", "sulfure"].includes(r) && racas.some((x) => singular(x) === "suraggel")) return { pode: true, motivo: "raça" };
	if (classes.some((c) => cls.includes(c))) return { pode: true, motivo: "classe" };
	return { pode: false, motivo: `${deus.nome} aceita como devotos: ${deus.devotos ?? "—"}` };
}

/** Classes de um personagem (itens de classe), com a básica de cada variante. */
export function classesDoAtor(actor, CLASSES = {}) {
	const slug = (t) => sem(t).replace(/[^a-z0-9]/g, "");
	const chaves = new Set();
	for (const item of actor?.items ?? []) {
		if (item.type !== "classe") continue;
		const s = slug(item.name);
		const k = Object.keys(CLASSES).find((x) => x === s || slug(CLASSES[x].nome) === s) ?? s;
		chaves.add(k);
		if (CLASSES[k]?.variante) chaves.add(CLASSES[k].variante);
	}
	return [...chaves];
}
