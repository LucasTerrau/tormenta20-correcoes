import { acumuloBonus, defesaAcessorios, reducaoCusto } from "./acumulo-bonus.mjs";
import aprimoramentoCustoZero from "./aprimoramento-custo-zero.mjs";
import assistenteEfeitos from "./assistente-efeitos.mjs";
import atributosDinamicos from "./atributos-dinamicos.mjs";
import condicaoPorNome from "./condicao-por-nome.mjs";
import criarAprimoramento from "./criar-aprimoramento.mjs";
import custoPmReal from "./custo-pm-real.mjs";
import dadosCompendios from "./dados-compendios.mjs";
import descanso from "./descanso.mjs";
import descricaoDeEfeito from "./descricao-de-efeito.mjs";
import menuDoChat from "./menu-do-chat.mjs";
import editorDeCampos from "./editor-de-campos.mjs";
import ataqueDePoder from "./ataque-de-poder.mjs";
import duracaoCondicoes from "./duracao-condicoes.mjs";
import cdPersonagem from "./cd-personagem.mjs";
import tamanhoArma from "./tamanho-arma.mjs";
import tamanhoCriatura from "./tamanho-criatura.mjs";
import melhoriasItens, { limitesMelhorias, melhoriasNaArma } from "./melhorias.mjs";
import abaAprimoramentos from "./aba-aprimoramentos.mjs";
import aprimoramentosExtras from "./aprimoramentos-extras.mjs";
import chanceDeFalha from "./chance-de-falha.mjs";
import poderesAutomaticos from "./poderes-automaticos.mjs";
import { bonusDeUso, circuloMinimo, limitePM, truqueExclusivo } from "./dialogo-magia.mjs";
import duracaoAprimoramento from "./duracao.mjs";
import duracaoRolada from "./duracao-rolada.mjs";
import efeitoBase from "./efeito-base.mjs";
import encantosAtivados from "./encantos-ativados.mjs";
import efeitosAntigos from "./efeitos-antigos.mjs";
import escaladaCondicoes from "./escalada-condicoes.mjs";
import expiracaoTokens from "./expiracao-tokens.mjs";
import macroSemEvento from "./macro-sem-evento.mjs";
import oleos from "./oleos.mjs";
import penalidadeArmadura from "./penalidade-armadura.mjs";
import resistenciaCondicao from "./resistencia-condicao.mjs";
import sangrando from "./sangrando.mjs";
import sustentadas from "./sustentadas.mjs";
import visao from "./visao.mjs";
import luzDoDia from "./luz-do-dia.mjs";
import cdNpc from "./cd-npc.mjs";
import atributoArma from "./atributo-arma.mjs";
import ferimentos from "./ferimentos.mjs";
import combateTatico from "./combate-tatico.mjs";
import pvPmAtributos from "./pv-pm-atributos.mjs";
import tiposDeCriatura from "./tipos-de-criatura.mjs";
import condicoesExtras from "./condicoes-extras.mjs";
import condicoesMundoNovo from "./condicoes-mundo-novo.mjs";
import esotericos from "./esotericos.mjs";
import subirNivel from "./subir-nivel.mjs";
import proficiencia from "./proficiencia.mjs";
import perdaCarisma from "./perda-carisma.mjs";
import curaAcelerada from "./cura-acelerada.mjs";
import recarga from "./recarga.mjs";
import danoEspecial from "./dano-especial.mjs";
import magiaArmadura from "./magia-armadura.mjs";
import consumiveis from "./consumiveis.mjs";
import testes from "./testes.mjs";
import combinacoes from "./combinacoes.mjs";
import cargasMagimarciais from "./cargas-magimarciais.mjs";
import recompensas from "./recompensas.mjs";
import tesouro from "./tesouro.mjs";
import encantosCritico from "./encantos-critico.mjs";
import alimentacao from "./alimentacao.mjs";
import fabricacao from "./fabricacao.mjs";
import danoMagico from "./dano-magico.mjs";
import doencas from "./doencas.mjs";
import assistentes from "./assistentes.mjs";
import imunidadeCondicoes from "./imunidade-condicoes.mjs";
import magiasConcedidas from "./magias-concedidas.mjs";
import escolhasDeMagia from "./escolhas-de-magia.mjs";
import escolhasDePericia from "./escolhas-de-pericia.mjs";
import invocacoes from "./invocacoes.mjs";
import classesGuia from "./classes-guia.mjs";
import penalidadeImplantes from "./implantes.mjs";
import distincoes from "./distincoes.mjs";
import poderesDeDano from "./poderes-de-dano.mjs";
import poderesDeUso from "./poderes-de-uso.mjs";
import conjurarArma from "./conjurar-arma.mjs";
import sedeDeBatalha from "./sede-de-batalha.mjs";
import usoPorNome from "./uso-por-nome.mjs";
import criticoArmaNatural from "./critico-arma-natural.mjs";
import engenhocas from "./engenhocas.mjs";
import atributoNosEfeitos from "./atributo-nos-efeitos.mjs";

/**
 * Lista de correções. Cada uma vira uma opção (ligada por padrão) nas configurações do módulo.
 * Campos: id, name, hint, init() (registro no "init"), ready() opcional.
 */
export const FIXES = [
	efeitosAntigos,
	dadosCompendios,
	descricaoDeEfeito,
	menuDoChat,
	editorDeCampos,
	ataqueDePoder,
	acumuloBonus,
	reducaoCusto,
	defesaAcessorios,
	bonusDeUso,
	limitePM,
	circuloMinimo,
	truqueExclusivo,
	efeitoBase,
	duracaoAprimoramento,
	duracaoRolada,
	aprimoramentoCustoZero,
	criarAprimoramento,
	condicoesMundoNovo,
	condicaoPorNome,
	custoPmReal,
	macroSemEvento,
	assistenteEfeitos,
	expiracaoTokens,
	oleos,
	escaladaCondicoes,
	sangrando,
	resistenciaCondicao,
	visao,
	luzDoDia,
	atributosDinamicos,
	penalidadeArmadura,
	sustentadas,
	descanso,
	encantosAtivados,
	duracaoCondicoes,
	cdPersonagem,
	tamanhoArma,
	tamanhoCriatura,
	melhoriasItens,
	limitesMelhorias,
	melhoriasNaArma,
	aprimoramentosExtras,
	abaAprimoramentos,
	chanceDeFalha,
	poderesAutomaticos,
	cdNpc,
	atributoArma,
	ferimentos,
	combateTatico,
	pvPmAtributos,
	tiposDeCriatura,
	condicoesExtras,
	esotericos,
	subirNivel,
	proficiencia,
	perdaCarisma,
	curaAcelerada,
	recarga,
	danoEspecial,
	magiaArmadura,
	consumiveis,
	testes,
	combinacoes,
	cargasMagimarciais,
	recompensas,
	tesouro,
	encantosCritico,
	alimentacao,
	fabricacao,
	danoMagico,
	doencas,
	assistentes,
	imunidadeCondicoes,
	magiasConcedidas,
	escolhasDeMagia,
	escolhasDePericia,
	invocacoes,
	classesGuia,
	penalidadeImplantes,
	distincoes,
	poderesDeDano,
	poderesDeUso,
	conjurarArma,
	sedeDeBatalha,
	usoPorNome,
	criticoArmaNatural,
	// Por último: embrulha o roll por dentro dos outros, para zerar o custo antes do sistema ler.
	engenhocas,
	atributoNosEfeitos
];
