import { Component, inject, input, output, signal } from '@angular/core';
import { LocationStrategy } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { AvisosService } from '../core/avisos.service';
import { ComunidadesService } from '../core/comunidades.service';
import { Comentario, Publicacao } from '../core/modelos';
import { linkSeguro, tempoAtras } from '../core/util';
import { EnquetesService } from '../core/enquetes.service';
import { Avatar, Icone } from './componentes';
import { SeloStatus, seloDoEstado } from './selo-status';
import { NoBody } from './no-body';
import { PluralPipe } from './plural';

/** Card de publicação no estilo da apresentação: autor, comunidade, texto, link, curtir/comentar/compartilhar/denunciar. */
@Component({
  selector: 'app-publicacao',
  imports: [NoBody, PluralPipe, FormsModule, RouterLink, Avatar, Icone, SeloStatus],
  template: `
    @let p = pub();
    <article class="post" [class.post-verificado]="p.verificada">
      <header class="post-topo">
        <a [routerLink]="['/pessoas', p.autor.id]" class="post-autor-foto" [attr.aria-label]="'Perfil de ' + p.autor.nome"><app-avatar [nome]="p.autor.nome" [url]="p.autor.foto_url" [tamanho]="44" /></a>
        <div class="post-autor">
          <strong>
            <a [routerLink]="['/pessoas', p.autor.id]" class="post-autor-nome">{{ p.autor.nome }}</a>
            @if (p.verificada) { <app-icone nome="verified" class="selo-azul" /> }
          </strong>
          <small>
            {{ tempo(p.criado_em) }}
            @if (mostrarComunidade() && p.comunidade_slug) {
              · Em <a [routerLink]="['/comunidades', p.comunidade_slug]">{{ p.comunidade_nome }}</a>
            }
          </small>
        </div>
        <span class="post-selos">
          @if (p.meme) { <span class="post-tipo" data-tipo="meme"><app-icone nome="mood" /> Meme</span> }
          @else if (p.checagem) { <span class="post-tipo" data-tipo="checagem"><app-icone nome="fact_check" /> Checagem</span> }
          @else if (enquetes.de(p.id)) { <span class="post-tipo" data-tipo="enquete"><app-icone nome="poll" /> Enquete</span> }
          <app-selo [tipo]="p.verificada ? 'verificado' : 'usuario'" />
          @if (ehNovo(p.criado_em)) { <app-selo tipo="novo" /> }
        </span>
      </header>

      <p class="post-texto">{{ p.texto }}</p>

      @if (p.imagem_url) {
        <figure class="post-midia" [class.post-meme]="!!p.meme">
          <img [src]="p.imagem_url" [alt]="p.meme ? 'Meme: ' + p.meme.topo + ' / ' + p.meme.base : 'Imagem da publicação'" />
          @if (p.meme; as m) {
            @if (m.topo) { <figcaption class="meme-topo">{{ m.topo }}</figcaption> }
            @if (m.base) { <figcaption class="meme-base">{{ m.base }}</figcaption> }
          }
        </figure>
      }

      @if (p.checagem; as c) {
        <div class="post-checagem">
          <span class="post-checagem-k"><app-icone nome="fact_check" /> Conferido no Fato ou Fake</span>
          <q>{{ c.afirmacao }}</q>
          <app-selo [tipo]="seloDe(c.estado)" />
          <p>{{ c.resumo }}</p>
          @if (c.fonte; as f) { <a [href]="f.url" target="_blank" rel="noopener noreferrer"><app-icone nome="link" /> Fonte: {{ f.titulo }}</a> }
        </div>
      }

      @if (link(p.link_url); as l) {
        <a class="post-link" [href]="l" target="_blank" rel="noopener noreferrer nofollow ugc">
          <app-icone nome="link" />
          <span><strong>{{ dominio(l) }}</strong><small>{{ l }}</small></span>
          <app-icone nome="open_in_new" />
        </a>
      }

      @if (enquetes.de(p.id); as e) {
        @let total = soma(e.votos);
        <div class="enquete" role="group" [attr.aria-label]="'Enquete: ' + (total | plural: 'voto' : 'votos')">
          @for (o of e.opcoes; track $index; let i = $index) {
            <button type="button" class="enquete-opcao" [class.votada]="e.meuVoto === i" [attr.aria-pressed]="e.meuVoto === i" (click)="enquetes.votar(p.id, i)">
              @if (e.meuVoto !== undefined) { <span class="enquete-barra" [style.width.%]="pct(e.votos[i], total)"></span> }
              <span class="enquete-texto">@if (e.meuVoto === i) { <app-icone nome="check_circle" /> } {{ o }}</span>
              @if (e.meuVoto !== undefined) { <strong>{{ pct(e.votos[i], total) }}%</strong> }
            </button>
          }
          <small class="texto-suave">{{ total | plural: 'voto' : 'votos' }} · {{ e.meuVoto === undefined ? 'toque numa opção para votar' : 'toque de novo para desfazer' }}</small>
        </div>
      }

      <div class="post-contagem">
        <span>@if (p.total_curtidas) { <span class="bolinha-curtida"><app-icone nome="thumb_up" /></span> {{ p.total_curtidas }} }</span>
        <button type="button" class="link-discreto" (click)="alternarComentarios()">{{ p.total_comentarios | plural: 'comentário' : 'comentários' }}</button>
      </div>

      <footer class="post-acoes">
        <button type="button" (click)="curtir()" [attr.aria-pressed]="p.curtida_por_mim" [class.ativo]="p.curtida_por_mim">
          <app-icone nome="thumb_up" /> Curtir
        </button>
        <button type="button" (click)="alternarComentarios()" [attr.aria-expanded]="comentarios() !== null">
          <app-icone nome="chat_bubble" /> Comentar
        </button>
        <button type="button" (click)="compartilhar()"><app-icone nome="share" /> Compartilhar</button>
        @if (!minha(p.autor.id)) {
          <button type="button" (click)="abrirDenuncia()" class="acao-denunciar" aria-label="Denunciar publicação">
            <app-icone nome="flag" /> <span class="so-desktop">Denunciar</span>
          </button>
        }
      </footer>

      @if (comentarios(); as lista) {
        <section class="comentarios" aria-label="Comentários">
          @for (co of lista; track co.id) {
            <div class="comentario">
              <app-avatar [nome]="co.autor.nome" [url]="co.autor.foto_url" [tamanho]="32" />
              <div class="comentario-balao">
                <strong>{{ co.autor.nome }}</strong> <small>{{ tempo(co.criado_em) }}</small>
                <p>{{ co.texto }}</p>
              </div>
              @if (!minha(co.autor.id)) {
              <button type="button" class="botao-icone botao-icone-p" aria-label="Denunciar comentário" (click)="abrirDenuncia(co.id)">
                <app-icone nome="flag" />
              </button>
              }
            </div>
          } @empty {
            <p class="texto-suave">Nenhum comentário ainda. Comece a conversa.</p>
          }
          @if (auth.logado()) {
            <form class="comentar" (submit)="$event.preventDefault(); comentar()">
              <app-avatar [nome]="auth.usuario()?.nome ?? ''" [url]="auth.usuario()?.foto_url" [tamanho]="32" />
              <label [for]="'com-' + p.id" class="sr-only">Escreva um comentário</label>
              <input [id]="'com-' + p.id" [name]="'com-' + p.id" [(ngModel)]="novoComentario" maxlength="1000" placeholder="Escreva um comentário..." />
              <button class="botao botao-p" type="submit" [disabled]="!novoComentario.trim()">Enviar</button>
            </form>
          } @else {
            <p class="texto-suave"><a routerLink="/entrar">Entre</a> para comentar.</p>
          }
        </section>
      }
    </article>

    @if (denunciando()) {
      <div appNoBody class="modal-fundo" (click)="denunciando.set(null)">
        <form class="modal" role="dialog" aria-modal="true" aria-labelledby="titulo-denuncia"
          (click)="$event.stopPropagation()" (submit)="$event.preventDefault(); enviarDenuncia()" (keydown.escape)="denunciando.set(null)">
          <h2 id="titulo-denuncia">Denunciar {{ denunciando()?.comentario_id ? 'comentário' : 'publicação' }}</h2>
          <p class="texto-suave">Uma pessoa da moderação vai analisar. A IA não decide sozinha.</p>
          <fieldset>
            <legend>Motivo</legend>
            @for (m of motivos; track m) {
              <label class="opcao"><input type="radio" name="motivo" [value]="m" [(ngModel)]="motivo" /> {{ m }}</label>
            }
          </fieldset>
          <div class="campo-form">
            <label for="den-detalhe">Detalhes (opcional)</label>
            <textarea id="den-detalhe" name="detalhe" [(ngModel)]="detalhe" rows="3" maxlength="500" placeholder="Se for desinformação, cole o link da fonte que desmente."></textarea>
          </div>
          <div class="modal-acoes">
            <button type="button" class="botao botao-fantasma" (click)="denunciando.set(null)">Cancelar</button>
            <button type="submit" class="botao botao-perigo">Enviar denúncia</button>
          </div>
        </form>
      </div>
    }
  `,
})
export class PublicacaoCard {
  protected seloDe(estado: string) {
    return seloDoEstado(estado);
  }
  protected ehNovo = (iso: string) => Date.now() - new Date(iso).getTime() < 86400000;
  protected enquetes = inject(EnquetesService);
  protected soma = (v: number[]) => v.reduce((a, b) => a + b, 0);
  protected pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0);
  protected auth = inject(AuthService);
  private service = inject(ComunidadesService);
  private avisos = inject(AvisosService);
  private router = inject(Router);
  private local = inject(LocationStrategy);

  readonly pub = input.required<Publicacao>();
  readonly mostrarComunidade = input(false);
  /** Avisa a página para recarregar a lista depois de curtir/comentar. */
  readonly mudou = output<void>();

  protected readonly comentarios = signal<Comentario[] | null>(null);
  protected novoComentario = '';
  protected readonly denunciando = signal<{ comentario_id?: number } | null>(null);
  protected motivo = '';
  protected detalhe = '';
  protected readonly motivos = [
    'Desinformação (fato desmentido por fonte confiável)',
    'Discurso de ódio, assédio ou ameaça',
    'Dados pessoais de outra pessoa',
    'Spam ou propaganda',
    'Outro motivo',
  ];
  protected readonly tempo = tempoAtras;
  protected readonly link = linkSeguro;

  protected dominio(url: string): string {
    return new URL(url).hostname.replace(/^www\./, '');
  }

  /** Ninguém denuncia o que é da própria conta. */
  protected minha(autorId: string): boolean {
    return this.auth.usuario()?.id === autorId;
  }

  private exigirConta(): boolean {
    if (this.auth.logado()) return true;
    this.router.navigate(['/entrar'], { queryParams: { voltar: this.router.url } });
    return false;
  }

  protected async curtir() {
    if (!this.exigirConta()) return;
    try {
      await this.service.alternarCurtida(this.pub());
      this.mudou.emit();
    } catch (e) {
      this.avisos.erro(e);
    }
  }

  protected async alternarComentarios() {
    if (this.comentarios()) this.comentarios.set(null);
    else this.comentarios.set(await this.service.comentarios(this.pub().id));
  }

  protected async comentar() {
    const texto = this.novoComentario.trim();
    if (!texto || !this.exigirConta()) return;
    try {
      await this.service.comentar(this.pub().id, texto);
      this.novoComentario = '';
      this.comentarios.set(await this.service.comentarios(this.pub().id));
      this.mudou.emit();
    } catch (e) {
      this.avisos.erro(e);
    }
  }

  protected async compartilhar() {
    const slug = this.pub().comunidade_slug;
    const caminho = this.local.prepareExternalUrl(slug ? `/comunidades/${slug}` : this.router.url);
    const url = new URL(caminho, location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      this.avisos.mostrar('Link copiado! É só colar onde quiser compartilhar.');
    } catch {
      this.avisos.mostrar(`Copie o link: ${url}`);
    }
  }

  protected abrirDenuncia(comentario_id?: number) {
    if (!this.exigirConta()) return;
    this.motivo = this.motivos[0];
    this.detalhe = '';
    this.denunciando.set({ comentario_id });
  }

  protected async enviarDenuncia() {
    const alvo = this.denunciando();
    if (!alvo) return;
    const motivo = this.detalhe.trim() ? `${this.motivo}: ${this.detalhe.trim()}` : this.motivo;
    try {
      await this.service.denunciar({ publicacao_id: this.pub().id, comentario_id: alvo.comentario_id }, motivo);
      this.denunciando.set(null);
      this.avisos.mostrar('Denúncia enviada. A moderação humana vai analisar.');
    } catch (e) {
      this.avisos.erro(e);
    }
  }
}
