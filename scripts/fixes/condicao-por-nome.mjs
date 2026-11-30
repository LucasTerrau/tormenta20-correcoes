/**
 * Bug: aprimoramentos com a alteração `condicao` procuram a condição por
 * `CONFIG.statusEffects[valor.toLowerCase()]`. Isso só funciona quando o valor já é o id
 * (ex.: "emchamas"); valores escritos como no livro ("em chamas", "imóvel") falham em silêncio.
 * Afeta Explosão de Chamas, Lança Ígnea e Campo de Força, entre outros.
 * Correção: cria apelidos não enumeráveis em CONFIG.statusEffects (nome, nome sem acento,
 * nome sem espaço) que apontam para a condição real, depois que o sistema monta a lista. Como não são enumeráveis, não aparecem
 * em listas de condições nem no HUD do token.
 */
export default {
	id: "condicaoPorNome",
	name: "Condições aplicadas por nome",
	hint: "Aprimoramentos que aplicam condições escritas por extenso (\"em chamas\", \"imóvel\") passam a funcionar.",
	init() {
		Hooks.once("ready", () => instalarApelidos().catch((error) => console.warn("tormenta20-correcoes | Falha nos apelidos das condições.", error)));
	}
};

function aliasesFor(id, name) {
	const lower = String(name ?? "").toLowerCase().trim();
	const plain = lower.normalize("NFD").replace(/[̀-ͯ]/g, "");
	return new Set([lower, plain, lower.replaceAll(" ", ""), plain.replaceAll(" ", "")].filter((a) => a && a !== id));
}

/**
 * O sistema monta CONFIG.statusEffects no "ready", a partir do compêndio de condições, e troca o objeto inteiro; os
 * apelidos criados antes disso (no "setup") se perdiam, e a 1.6.7 nem tem mais CONFIG.T20.conditions. Espera a lista
 * do sistema e cria os apelidos a partir do nome de cada condição.
 */
async function instalarApelidos() {
	// O sistema monta a lista uma condição por vez e só no fim marca as especiais (cego): espera a lista inteira.
	for (let i = 0; i < 150 && CONFIG.specialStatusEffects?.BLIND !== "cego"; i++) await new Promise((r) => setTimeout(r, 100));
	const statuses = CONFIG.statusEffects;
	if (!statuses) return;
	for (const [id, condition] of Object.entries(statuses)) {
		for (const alias of aliasesFor(id, condition?.name)) {
			if (Object.prototype.hasOwnProperty.call(statuses, alias)) continue;
			// Getter não enumerável: não aparece em listas de condições nem no HUD do token.
			Object.defineProperty(statuses, alias, {
				get: () => CONFIG.statusEffects[id],
				enumerable: false,
				configurable: true
			});
		}
	}
}
