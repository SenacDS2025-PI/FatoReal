import { Component, computed, input } from '@angular/core';
import { EvidenciaFatoBot } from '../core/modelos';
import { linkSeguro } from '../core/util';

/** Um pedaço da resposta: texto comum ou um grupo de citações (ex.: ¹˒²). */
export type ParteResposta = { texto: string } | { citacoes: CitacaoResposta[] };

export interface CitacaoResposta {
  /** Número mostrado para a pessoa: 1, 2, 3... na ordem em que aparecem. */
  num: number;
  fonte: string;
  resumo: string;
  url: string | null;
}

/**
 * A IA cita as evidências pelo número da lista inteira ("[11]", "[16][17]"), o que não diz nada
 * para quem lê. Aqui cada citação vira um número pequeno e clicável (1, 2, 3... na ordem da
 * resposta), e a lista "Fontes desta resposta" explica o que cada número é.
 */
export function montarCitacoes(texto: string, evidencias: EvidenciaFatoBot[] = []): { partes: ParteResposta[]; lista: CitacaoResposta[] } {
  const lista: CitacaoResposta[] = [];
  const porIndice = new Map<number, CitacaoResposta>();
  const partes: ParteResposta[] = [];
  // Um grupo = uma ou mais referências coladas ("[16][17][18]" ou "[11, 12]").
  const re = /\s*((?:\[\d+(?:\s*[,;]\s*\d+)*\]\s*)+)/g;
  let fim = 0;
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    const nums = [...m[1].matchAll(/\d+/g)].map((x) => Number(x[0]));
    const citacoes = nums
      .map((n) => {
        const e = evidencias[n - 1];
        if (!e) return null; // número que não existe: não vira link
        if (!porIndice.has(n)) {
          const c = { num: lista.length + 1, fonte: e.fonte, resumo: resumir(e.texto), url: linkSeguro(e.url) };
          porIndice.set(n, c);
          lista.push(c);
        }
        return porIndice.get(n)!;
      })
      .filter((c): c is CitacaoResposta => !!c)
      .filter((c, i, a) => a.indexOf(c) === i);
    if (m.index > fim) partes.push({ texto: texto.slice(fim, m.index) });
    if (citacoes.length) partes.push({ citacoes });
    // Mantém a quebra de linha que vinha depois da citação.
    const depois = m[1].match(/\n+\s*$/);
    if (depois) partes.push({ texto: '\n' });
    fim = m.index + m[0].length;
  }
  if (fim < texto.length) partes.push({ texto: texto.slice(fim) });
  return { partes, lista };
}

function resumir(t: string, max = 160): string {
  const limpo = t.replace(/\s+/g, ' ').trim();
  return limpo.length > max ? limpo.slice(0, max - 1).trimEnd() + '…' : limpo;
}

/** Texto para ler em voz alta, sem os números das citações. */
export function semCitacoes(texto: string): string {
  return texto.replace(/\s*\[\d+(?:\s*[,;]\s*\d+)*\]/g, '');
}

/** Texto da resposta do FatoBot com as citações como números clicáveis + "Fontes desta resposta". */
@Component({
  selector: 'app-resposta-fatobot',
  template: `<p>@for (p of montado().partes; track $index) {@if ('citacoes' in p) {<sup class="cit">@for (c of p.citacoes; track c.num; let ultimo = $last) {@if (c.url) {<a [href]="c.url" target="_blank" rel="noopener noreferrer" [title]="c.fonte + ': ' + c.resumo" [attr.aria-label]="'Fonte ' + c.num + ': ' + c.fonte">{{ c.num }}</a>} @else {<span [title]="c.fonte">{{ c.num }}</span>}@if (!ultimo) {<span aria-hidden="true">,</span>}}</sup>} @else {{{ p.texto }}}}</p>
    @if (montado().lista.length) {
      <div class="cit-lista">
        <strong>Fontes desta resposta</strong>
        <small>Os números no texto mostram de onde veio cada informação. Clique para conferir.</small>
        <ol>
          @for (c of montado().lista; track c.num) {
            <li [attr.value]="c.num">
              @if (c.url) {
                <a [href]="c.url" target="_blank" rel="noopener noreferrer">{{ c.fonte }}</a>
              } @else {
                <span>{{ c.fonte }}</span>
              }
              <span class="cit-resumo">{{ c.resumo }}</span>
            </li>
          }
        </ol>
      </div>
    }`,
  host: { class: 'resposta-fatobot' },
})
export class RespostaFatoBotTexto {
  readonly texto = input.required<string>();
  readonly evidencias = input<EvidenciaFatoBot[] | undefined>([]);
  protected readonly montado = computed(() => montarCitacoes(this.texto(), this.evidencias() ?? []));
  /** true quando a resposta tem citações (aí a lista numerada substitui a lista geral de fontes). */
  readonly temCitacoes = computed(() => this.montado().lista.length > 0);
}
