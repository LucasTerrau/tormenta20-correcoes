import { MODULE_ID } from "../constants.mjs";
import { wrap } from "../util.mjs";
import { tamanhoNatural } from "./tamanho-criatura.mjs";

/**
 * Regra (JdA p. 106, Tamanho): criaturas Minúsculas usam armas reduzidas (um passo a menos de dano);
 * Grandes e Enormes, armas aumentadas (um passo a mais); Colossais, armas gigantes (dois passos a mais).
 * "Uma criatura pode usar uma arma feita para até uma categoria de tamanho maior ou menor que a dela,
 * mas sofre –5 nos testes de ataque e a arma ocupa um espaço a mais ou a menos (mínimo meio espaço)."
 * O campo "Tamanho" da arma existia na ficha sem fazer nada (o próprio sistema o marca "Não Automatizado").
 * Correção:
 * - mudar o tamanho da arma na ficha ajusta o dado de dano e os espaços dela, como se faria à mão (armas
 *   de NPC já vêm com o dano do tamanho certo, por isso nada muda sozinho);
 * - personagem com arma de outra categoria de tamanho sofre –5 no ataque (a ficha de NPC já traz o valor
 *   final do livro). Não vale para o ataque desarmado nem para armas naturais (são o próprio corpo), e a
 *   arma é comparada com o tamanho natural da criatura: com Alterar Tamanho "seu equipamento se ajusta ao
 *   novo tamanho" (p. 179), então a arma acompanha (os passos ficam em tamanho-criatura.mjs) e não há –5.
 */
const PASSOS = { reduzida: -1, normal: 0, aumentada: 1, gigante: 2 };
const CATEGORIA_DA_ARMA = { reduzida: 0, normal: 1, aumentada: 2, gigante: 3 };
const CATEGORIA_DA_CRIATURA = { min: 0, peq: 1, med: 1, gra: 2, eno: 2, col: 3 };

/** Sobe ou desce o dado em passos pela tabela de dano do sistema (a mesma conta do efeito "passos"). */
export function darPassos(dano, passos) {
	const texto = String(dano ?? "");
	const base = texto.match(/^\d+d\d+|^\d+/)?.[0];
	if (!base || !passos) return texto;
	const procurado = { "2d4": "1d8", "2d6": "1d12", "3d4": "1d12" }[base] ?? base;
	const linha = (CONFIG.T20?.passosDano ?? []).find((l) => l.includes(procurado));
	if (!linha) return texto;
	const novo = Math.max(0, Math.min(linha.indexOf(procurado) + passos, linha.length - 1));
	return texto.replace(/^\d+d\d+|^\d+/, linha[novo]);
}

function penalidadeDeTamanho(item) {
	const actor = item.actor;
	if (actor?.type !== "character" || item.type !== "arma") return 0;
	if (item.system?.proficiencia === "natural" || /^ataque desarmado$/i.test(String(item.name ?? "").trim())) return 0;
	const arma = CATEGORIA_DA_ARMA[item.system?.size ?? "normal"];
	let tamanho = actor.system?.tracos?.tamanho ?? "med";
	try {
		tamanho = tamanhoNatural(actor);
	} catch {
		// sem a conta do tamanho natural, fica o efetivo
	}
	const criatura = CATEGORIA_DA_CRIATURA[tamanho];
	if (arma === undefined || criatura === undefined || arma === criatura) return 0;
	return -5;
}

export default {
	id: "tamanhoArma",
	name: "Tamanho da arma",
	hint: "Mudar o tamanho da arma (reduzida, aumentada, gigante) ajusta o dano em passos e os espaços; personagem com arma de outra categoria de tamanho sofre –5 no ataque (JdA p. 106).",
	init() {
		Hooks.on("preUpdateItem", (item, changes) => {
			if (item.type !== "arma" || !foundry.utils.hasProperty(changes, "system.size")) return;
			const antes = PASSOS[item.system.size ?? "normal"] ?? 0;
			const tamanho = foundry.utils.getProperty(changes, "system.size");
			const depois = PASSOS[tamanho] ?? 0;
			// Quem mudou o tamanho e o dano na mesma edição já fez a conta.
			if (antes === depois || foundry.utils.hasProperty(changes, "system.rolls")) return;
			// A conta parte sempre do dado da arma normal, guardado quando ela saiu do tamanho normal. Ir e voltar
			// pela tabela não é simétrico (2d6 sobe para 3d6, que desce para 1d12), e o dado novo ficava gravado.
			const guardado = item.getFlag(MODULE_ID, "armaNormal");
			const rolls = foundry.utils.deepClone(item._source.system.rolls ?? []);
			// Sem nada guardado (arma normal, ou mudada antes desta correção): o normal é o atual, descontado o tamanho.
			const original = guardado ?? {
				danos: rolls.map((r) => (r.type === "dano" && r.parts?.[0]?.[0] != null ? darPassos(r.parts[0][0], -antes) : null)),
				espacos: Number(item._source.system.espacos) - antes
			};
			const avisos = [];
			const aplicados = [];
			rolls.forEach((rolagem, i) => {
				const base = original.danos?.[i];
				if (rolagem.type !== "dano" || !rolagem.parts?.[0] || base == null) return;
				const anterior = rolagem.parts[0][0];
				// Dado mexido à mão depois da última mudança de tamanho (ou rolagem trocada de lugar): fica como está.
				if (guardado?.aplicados && guardado.aplicados[i] !== undefined && guardado.aplicados[i] !== anterior) return;
				rolagem.parts[0][0] = depois ? darPassos(base, depois) : base;
				aplicados[i] = rolagem.parts[0][0];
				if (rolagem.parts[0][0] !== anterior) avisos.push(`${anterior} → ${rolagem.parts[0][0]}`);
			});
			foundry.utils.setProperty(changes, "system.rolls", rolls);
			const espacos = Number(original.espacos);
			if (Number.isFinite(espacos) && espacos > 0) foundry.utils.setProperty(changes, "system.espacos", Math.max(0.5, espacos + depois));
			if (depois) foundry.utils.setProperty(changes, `flags.${MODULE_ID}.armaNormal`, { danos: original.danos, espacos: original.espacos, aplicados });
			else if (guardado) foundry.utils.setProperty(changes, `flags.${MODULE_ID}.armaNormal`, null);
			if (avisos.length) ui.notifications.info(`${item.name}: dano ${avisos.join(", ")} (arma ${tamanho}, JdA p. 106).`);
		});
		wrap("CONFIG.Item.documentClass.prototype.getAttackToHit", function (wrapped, ...args) {
			const resultado = wrapped(...args);
			const penalidade = penalidadeDeTamanho(this);
			if (penalidade && Array.isArray(resultado?.parts)) resultado.parts.push(String(penalidade));
			return resultado;
		});
	}
};
