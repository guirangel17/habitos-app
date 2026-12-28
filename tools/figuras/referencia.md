# Fichas de referência das figuras (v10)

Base de cada desenho animado. Toda figura é **de lado, olhando para a direita**, salvo as marcadas "frente".

## Regras gerais

**Ritmo.** A excêntrica (a descida) é mais lenta que a concêntrica.
- A ficha usa a notação de 4 dígitos (excêntrica · pausa embaixo · concêntrica · pausa em cima). O padrão é **2-0,3-1-0,5**: desce 2 s, para 0,3 s, sobe 1 s, trava 0,5 s.
- Evidência: a combinação "excêntrica mais lenta + concêntrica mais rápida" é a mais favorável à hipertrofia, segundo a revisão de 2021 (Wilk et al., Sports Med, doi 10.1007/s40279-021-01465-2). Isoladamente, nem o ritmo lento nem o rápido ganha.
- Nos isolados de pico (elevação pélvica, panturrilha, flexora) entra **1 s segurando no pico**.

**Âncora.** É o que não sai do lugar.
- A âncora fica fixa no mundo. As pernas ou os braços fecham por **IK de 2 ossos** (cadeia fechada).
- Sem isso, o pé "patina" no agachamento e a mão sai do chão na flexão.

**Escorço** (`sb`/`sa`). Movimento que vai "para dentro da tela" (cotovelo no supino, pegada aberta na puxada) encurta o osso na projeção lateral. Sem o escorço, o cotovelo do supino teria que passar por dentro do banco.

**Trajetória.** O ponto rastreado (barra, mão, quadril) vira um arco tracejado com a seta no sentido da concêntrica.

**Erro.** Variação da pose com o ponto do erro marcado em âmbar (nunca vermelho, pelo princípio 1). Erro que só se vê de frente (joelho para dentro) fica no texto e não ganha pose lateral errada.

## Pilotos do protótipo

| id | âncora | fases (ritmo) | rastreia | início → fim | erro mostrado |
|---|---|---|---|---|---|
| agachamento (goblet) | tornozelo (IK nas pernas) | desce 2 · embaixo 0,3 · sobe 1 · em pé 0,6 | quadril | em pé → coxa paralela, tronco ~30° à frente, ombro sobre o meio do pé, halter no peito, cotovelo entre os joelhos | tronco desaba (~55°) e o calcanhar sai do chão |
| supino | ombro no banco | desce 2 · toca 0,3 · sobe 1 · trava 0,5 | barra (punho) | braço vertical sobre o ombro → barra no peito baixo, antebraço vertical, braço a ~45° do tronco (escorço) | barra no alto do peito/pescoço = cotovelo aberto a 90° |
| puxada | quadril no banco, coxa sob o rolo | puxa 1 · aperta 0,4 · volta 2 · alonga 0,5 | barra (punho) | braços estendidos acima, tronco 5° para trás → barra no alto do peito, cotovelos para baixo e para trás, tronco ~15° | jogar o tronco para trás (~35°) para baixar |
| elevação pélvica | ombro no banco + pés (IK) | sobe 1 · segura 1 · desce 2 · embaixo 0,3 | quadril | quadril perto do chão → tronco paralelo ao chão, canela vertical, queixo levemente para baixo | passar do ponto: lombar arqueia, costelas abrem, cabeça para trás |

## Demais movimentos (aplicar na Fase 4, em lotes: primeiro os do plano)

| pose | âncora | ritmo | rastreia | pontos de forma | erro |
|---|---|---|---|---|---|
| ponte_gluteo | ombros no chão + pés | 1·1·2·0,3 | quadril | sobe até a linha joelho-quadril-ombro | lombar empurra (arqueia) |
| supino_inclinado | banco | 2·0,3·1·0,5 | punho | banco ~30°, halter desce até a linha do peito alto | banco a 45°+ (vira ombro) |
| supino_maquina | banco | 2·0·1·0,5 | punho | pegada na linha do peito médio | banco baixo (pegada acima do ombro) |
| flexao | mãos + pés | 2·0,3·1·0,5 | ombro | corpo em prancha reta, cotovelo ~45° | quadril caindo |
| crucifixo | banco | 2·0,3·1·0,5 | punho | cotovelo levemente dobrado e fixo, arco amplo | esticar e dobrar o cotovelo (vira supino) |
| peck_deck / crossover | pés / banco | 2·0·1·0,5 | punho | arco do abraço, cotovelo fixo | ombro vai para frente |
| remada_curvada | pés | 1·0,4·2·0 | punho | tronco ~45°, coluna neutra, puxa para o umbigo | lombar arredondada / tronco subindo |
| remada_serrote | joelho + mão no banco | 1·0,4·2·0 | punho | cotovelo rente ao corpo, puxa para o quadril | girar o tronco |
| remada_baixa | pés na plataforma | 1·0,4·2·0,3 | punho | tronco firme, peito aberto | balançar o tronco |
| remada_maquina | peito no apoio | 1·0,4·2·0 | punho | peito colado | tirar o peito do apoio |
| face_pull | pés | 1·0,5·2·0 | punho | mãos ao lado das orelhas, cotovelo alto | virar remada (cotovelo baixo) |
| crucifixo_inverso | pés | 1·0,4·2·0 | punho | tronco inclinado, braço abre de lado | balançar |
| desenvolvimento | quadril no banco | 2·0·1·0,3 | punho | sobe na linha da orelha, antebraço vertical | lombar arqueada |
| elevacao_lateral (frente) | pés | 1·0,3·2·0 | punho | até a linha do ombro, cotovelo levemente dobrado | subir acima do ombro / encolher |
| rosca / rosca_polia | pés | 1·0,3·2·0 | punho | cotovelo parado ao lado do tronco | cotovelo vai para frente |
| triceps_testa | banco | 2·0·1·0,3 | punho | braço fixo ~100°, só o cotovelo dobra | cotovelo abre / ombro mexe |
| triceps_polia | pés | 1·0,3·2·0 | punho | cotovelo colado ao corpo | cotovelo sobe e desce |
| mergulho_banco | mãos no banco + calcanhar | 2·0·1·0 | ombro | desce até o braço ~paralelo | descer demais |
| pallof | pés | 2 de saída · 2 segurando · 2 de volta | punho | braços saem e voltam sem o tronco girar | tronco gira |
| leg_press | costas no encosto + pés (IK) | 2·0,3·1·0,3 | joelho | joelho até ~90°, lombar colada | quadril "enrola" no fundo |
| v_squat | ombro na almofada + pés | 2·0,3·1·0,3 | quadril | calcanhar no chão | calcanhar sai |
| stiff | pés | 2·0,3·1·0 | punho | quadril vai para trás, joelho quase fixo, peso rente à perna | coluna arredonda |
| pull_through | pés | 2·0·1·0,5 | quadril | dobradiça de quadril, braços passivos | agachar |
| bulgaro | pé da frente + pé de trás no banco | 2·0,3·1·0 | quadril | tronco levemente à frente, joelho segue o pé | pé perto do banco |
| step_up | pé no caixote | 1·0,3·2·0 | quadril | sobe pela perna de cima | impulso da perna de baixo |
| extensora | quadril no banco | 1·1·2·0 | tornozelo | estica sem travar | trancar o joelho com carga |
| flexora / mesa_flexora | quadril no banco | 1·1·2·0 | tornozelo | quadril colado | quadril sobe |
| panturrilha_pe / calcanhar_anilha | ponta do pé | 1·1·2·0,5 | tornozelo | amplitude total, pausa embaixo | quicar / amplitude curta |
| panturrilha_sentado / leg_press | ponta do pé | 1·1·2·0,5 | tornozelo | idem | idem |
| tibial / tibial_parede | calcanhar | 1·0,5·1,5·0 | ponta | só o tornozelo mexe | perna inteira mexe |
| prancha / prancha_lateral / copenhagen | antebraço + pés | isometria: respiração lenta (pulso) | quadril | linha reta | quadril alto ou caído |
| abducao / adutora / abducao_elastico (frente) | quadril no banco / pés | 1·0,5·2·0 | joelho | abre e volta sem bater | bater as almofadas / inclinar o tronco |
