import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Consulta fixa das regras da mesa. O sistema não aplica nada daqui: quem julga é o mestre. */
@Component({
  selector: 'app-mestre-regras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="regras">
      <section class="cartao">
        <h2 class="cartao__titulo">As três ações do jogador</h2>
        <ol class="regras__lista numerada">
          <li><strong>Investigar algo</strong> — o jogador diz o que procura e rola 1d20 contra a pista.</li>
          <li><strong>Interrogar alguém</strong> — conversa na mesa, sem fluxo próprio: você libera o que quiser pelo painel.</li>
          <li><strong>Ajudar outro jogador</strong> — o ajudante gasta a vez dele, rola um d20 e dá bônus.</li>
        </ol>
        <p class="texto-menor texto-suave">
          O site não registra testes nem controle turnos. A ordem da mesa é sua.
        </p>
      </section>

      <section class="cartao">
        <h2 class="cartao__titulo">Faixas do d20</h2>
        <div class="grade-2">
          <div>
            <h3 class="regras__sub">Especialista na área da pista</h3>
            <table class="regras__tabela">
              @for (linha of faixaEspecialista; track linha[0]) {
                <tr>
                  <td>{{ linha[0] }}</td>
                  <td>nível {{ linha[1] }}</td>
                </tr>
              }
            </table>
          </div>
          <div>
            <h3 class="regras__sub">Não especialista</h3>
            <table class="regras__tabela">
              @for (linha of faixaNaoEspecialista; track linha[0]) {
                <tr>
                  <td>{{ linha[0] }}</td>
                  <td>nível {{ linha[1] }}</td>
                </tr>
              }
            </table>
            <p class="texto-menor texto-suave">Sozinho, sem especialidade, não chega ao nível 4.</p>
          </div>
        </div>
      </section>

      <section class="cartao">
        <h2 class="cartao__titulo">Bônus de quem ajuda</h2>
        <p class="texto-menor texto-suave">
          O ajudante rola 1d20 e soma no teste do colega. Se ele também for especialista na área da
          pista, o bônus dobra.
        </p>
        <table class="regras__tabela">
          @for (linha of bonus; track linha[0]) {
            <tr>
              <td>{{ linha[0] }}</td>
              <td>+{{ linha[1] }}</td>
              <td>+{{ linha[1] * 2 }} se for especialista</td>
            </tr>
          }
        </table>
        <p class="texto-menor texto-suave">O total pode passar de 20.</p>
      </section>

      <section class="cartao">
        <h2 class="cartao__titulo">Como ler o resultado</h2>
        <table class="regras__tabela regras__tabela--larga">
          <tr>
            <th>Quem testa</th>
            <th>Ajuda</th>
            <th>Leitura</th>
          </tr>
          @for (linha of resolucao; track $index) {
            <tr>
              <td>{{ linha[0] }}</td>
              <td>{{ linha[1] }}</td>
              <td>{{ linha[2] }}</td>
            </tr>
          }
        </table>
        <p class="texto-menor texto-suave">
          Se o nível calculado não existe naquela pista, a calculadora sugere o maior nível existente.
          Pista global ou sem área não tem especialista.
        </p>
      </section>

      <section class="cartao">
        <h2 class="cartao__titulo">O jogador nunca vê nível</h2>
        <p class="texto-menor texto-suave">
          Nível 1 a 4 é a sua régua, não a deles. Na pasta do detetive e no quadro só existe o texto
          que você liberou. Quando você sobe o nível de uma pista que ele já tinha, o texto é
          substituído sem dizer por quê.
        </p>
      </section>

      <section class="cartao">
        <h2 class="cartao__titulo">Sessão de caso</h2>
        <p class="texto-menor texto-suave">
          A aba <strong>Sessões</strong> escolhe qual caso está na mesa. Trocar de sessão troca
          pistas, NPCs e quadro para todo mundo, na hora, e o que o outro caso já tinha fica guardado.
        </p>
      </section>
    </div>
  `,
  styles: `
    .regras {
      display: grid;
      gap: var(--fresta);
    }
    .regras__sub {
      font-size: var(--texto-menor);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--cor-texto-suave);
      margin: 0 0 6px;
    }
    .regras__lista {
      margin: 0;
      padding-left: 20px;
      display: grid;
      gap: 6px;
    }
    .regras__tabela {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--texto-menor);
    }
    .regras__tabela td,
    .regras__tabela th {
      padding: 6px 8px;
      border-bottom: 1px solid var(--cor-borda);
      text-align: left;
    }
    .regras__tabela th {
      color: var(--cor-destaque);
      font-weight: 600;
    }
    .regras__tabela--larga td:nth-child(3) {
      color: var(--cor-texto-suave);
    }
  `,
})
export class Regras {
  readonly faixaEspecialista: [string, number][] = [
    ['1–5', 1],
    ['6–10', 2],
    ['11–15', 3],
    ['16–20', 4],
  ];

  readonly faixaNaoEspecialista: [string, number][] = [
    ['1–7', 1],
    ['8–14', 2],
    ['15–20', 3],
  ];

  readonly bonus: [string, number][] = [
    ['1–5', 1],
    ['6–10', 2],
    ['11–15', 3],
    ['16–20', 4],
  ];

  readonly resolucao: [string, string, string][] = [
    ['Especialista', 'sem ajuda ou com qualquer ajuda', 'd20 + bônus na faixa de especialista. Acima de 20 é nível 4.'],
    ['Não especialista', 'nenhuma', 'd20 na faixa de não especialista. Teto no nível 3.'],
    ['Não especialista', 'ajudado por especialista', 'd20 + bônus na faixa de especialista. 16 ou mais libera o nível 4.'],
    ['Não especialista', 'ajudado por não especialista', 'd20 + bônus na faixa de não especialista; passar de 20 libera o nível 4.'],
  ];
}
