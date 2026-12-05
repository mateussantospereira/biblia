import { PADRAO, VERSOES } from "./constantes";
import type { Estado, Rota } from "./tipos";

const CHAVE_ULTIMA_ROTA = "biblia:ultima-rota";

function segmentosDaUrl(): string[] {
  const base = import.meta.env.BASE_URL;
  const caminho = window.location.pathname.startsWith(base)
    ? window.location.pathname.slice(base.length)
    : window.location.pathname;

  return caminho.split("/").filter(Boolean);
}

function versaoPorSegmento(segmento?: string) {
  return VERSOES.find((v) => v.url === segmento) ?? VERSOES[0];
}

export function urlDoEstado(estado: Estado): string {
  const versao = versaoPorSegmento(estado.versao) ?? VERSOES.find((v) => v.id === estado.versao) ?? VERSOES[0];
  return `${import.meta.env.BASE_URL}${versao.url}/${estado.livro}/${estado.capitulo}`;
}

export function urlDoSumario(versaoId: string): string {
  const versao = VERSOES.find((v) => v.id === versaoId) ?? VERSOES[0];
  return `${import.meta.env.BASE_URL}${versao.url}/`;
}

export function lerRota(): Rota {
  const [segmentoVersao, livro, segmentoCapitulo] = segmentosDaUrl();
  const versao = versaoPorSegmento(segmentoVersao);

  // /{versao}/ ou / -> sumário
  if (!livro || !segmentoCapitulo) {
    return { pagina: "sumario", versao: versao.id };
  }

  const capitulo = Number(segmentoCapitulo);
  return {
    pagina: "leitura",
    estado: {
      versao: versao.id,
      livro,
      capitulo: Number.isInteger(capitulo) && capitulo > 0 ? capitulo : PADRAO.capitulo,
    },
  };
}

function ehVersaoConhecida(versao: string): boolean {
  return VERSOES.some((v) => v.id === versao);
}

/** A URL atual aponta explicitamente para leitura? (link direto) */
function urlTemLeitura(): boolean {
  const [, livro, segmentoCapitulo] = segmentosDaUrl();
  return Boolean(livro && segmentoCapitulo);
}

function lerUltimaRota(): Rota | null {
  try {
    const bruto = localStorage.getItem(CHAVE_ULTIMA_ROTA);
    if (!bruto) return null;

    const dados = JSON.parse(bruto) as {
      pagina?: string;
      versao?: string;
      estado?: Partial<Estado>;
    };
    if (!dados || typeof dados !== "object") return null;

    if (dados.pagina === "sumario") {
      return typeof dados.versao === "string" && ehVersaoConhecida(dados.versao)
        ? { pagina: "sumario", versao: dados.versao }
        : null;
    }

    const estado = dados.estado;
    if (dados.pagina === "leitura" && estado) {
      const { versao, livro, capitulo } = estado;
      const valido =
        typeof versao === "string" &&
        ehVersaoConhecida(versao) &&
        typeof livro === "string" &&
        livro.length > 0 &&
        typeof capitulo === "number" &&
        Number.isInteger(capitulo) &&
        capitulo > 0;
      if (valido) return { pagina: "leitura", estado: estado as Estado };
    }

    return null;
  } catch {
    return null;
  }
}

/** Salva a última rota visitada para retomar depois. */
export function salvarUltimaRota(rota: Rota): void {
  try {
    localStorage.setItem(CHAVE_ULTIMA_ROTA, JSON.stringify(rota));
  } catch {
    // armazenamento indisponível (modo privado/cota); segue sem persistir
  }
}

/**
 * Rota inicial do app. Links diretos têm prioridade; em URLs neutras
 * (raiz ou sumário), retoma a última rota visitada.
 */
export function lerRotaInicial(): Rota {
  if (urlTemLeitura()) return lerRota();
  return lerUltimaRota() ?? lerRota();
}

/** Compatibilidade: retorna um estado de leitura (usado onde faz sentido). */
export function lerUrl(): Estado {
  const rota = lerRota();
  if (rota.pagina === "leitura") return rota.estado;
  return { ...PADRAO, versao: rota.versao };
}

/** Navegação do usuário para leitura. */
export function escreverUrl(estado: Estado): void {
  window.history.pushState(null, "", urlDoEstado(estado));
}

/** Navegação do usuário para o sumário. */
export function escreverUrlSumario(versao: string): void {
  window.history.pushState(null, "", urlDoSumario(versao));
}

/** Correção automática da URL de leitura. */
export function sincronizarUrl(estado: Estado): void {
  window.history.replaceState(null, "", urlDoEstado(estado));
}

/** Correção automática da URL do sumário. */
export function sincronizarUrlSumario(versao: string): void {
  window.history.replaceState(null, "", urlDoSumario(versao));
}

