import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/** Move o elemento para o <body>: janelas (modais) não ficam presas nem cortadas por cartões com efeito. */
@Directive({ selector: '[appNoBody]' })
export class NoBody implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() { document.body.appendChild(this.el); }
  ngOnDestroy() { this.el.remove(); }
}
