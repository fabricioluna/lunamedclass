import type { ExamDefaults } from '../../utils/examCatalog.js';
import type { SimCase } from './simCase.js';

// As 7 fichas que completam o piloto de 9 casos (3 por porta), pedido do usuário em 2026-12-15:
// temas comuns e recorrentes aprovados em 2026-12-14, sem níveis de dificuldade. RASCUNHOS: o
// usuário aprova no lugar do professor enquanto este estiver de férias.

const UBS_DEFAULTS: ExamDefaults = {
  'beira-leito': 'Sem alterações relevantes.',
  ecg: 'ECG pedido. O resultado fica para a consulta de retorno.',
  laboratorio: 'Exame pedido. O resultado fica para a consulta de retorno.',
  imagem: 'Exame pedido e agendado. O resultado fica para a consulta de retorno.',
};

const CONSULTORIO_DEFAULTS: ExamDefaults = {
  'beira-leito': 'Sem alterações relevantes.',
  ecg: 'ECG pedido. O resultado fica para a consulta de retorno.',
  laboratorio: 'Exame pedido. O resultado fica para a consulta de retorno.',
  imagem: 'Exame pedido e agendado. O resultado fica para a consulta de retorno.',
};

export const UBS_ITU: SimCase = {
  id: 'ubs-itu-cistite',
  title: 'UBS: ardência para urinar (cistite não complicada)',
  setting: 'Demanda espontânea numa Unidade Básica de Saúde, quinta-feira à tarde.',
  reviewStatus: 'rascunho',
  patientName: 'Mariana',
  patientFacts: `Você é Mariana Souza, 26 anos, recepcionista, solteira, mora com uma amiga.
Há 2 dias sente ardência forte para urinar, vontade de urinar toda hora (vai ao banheiro de hora em hora, sai pouquinho), urgência e um peso no pé da barriga. Hoje de manhã a urina saiu meio rosada uma vez.
Não teve febre, calafrio, dor nas costas, enjoo ou vômito. Não tem corrimento, coceira ou cheiro diferente na vagina.
Última menstruação há 10 dias, normal. Toma anticoncepcional em comprimido todo dia, sem esquecer. Não acha que está grávida.
Teve uma infecção urinária parecida há mais ou menos 1 ano, tratou com remédio do posto e passou.
Começou a namorar há 3 semanas. Só conta isso se perguntarem sobre vida sexual ou relação sexual, e fica um pouco sem graça.
Bebe pouca água no trabalho e segura o xixi porque não pode sair da recepção.
Não tem alergia a remédio. Não tem doença crônica. Não fuma. Bebe socialmente.
A mãe tem em casa uma caixa de ciprofloxacino que sobrou; você pergunta se pode tomar esse.`,
  personality: 'Comunicativa, educada, com pressa porque precisa voltar ao trabalho. Fala de forma simples, sem termos médicos.',
  clinicalTruth: `Achados: PA 112x72 mmHg, FC 84 bpm, FR 14 irpm, temperatura 36,8 °C, SpO2 99%. Dor leve à palpação suprapúbica, Giordano negativo dos dois lados, sem outros achados. Fita reagente: leucócitos +++, nitrito positivo, sangue ++. Teste de gravidez negativo.
Diagnóstico: cistite aguda não complicada em mulher jovem, não gestante. O diagnóstico é clínico: urocultura não é necessária no primeiro atendimento de cistite não complicada (indicada se recorrência, falha de tratamento, gestante ou dúvida).
Pontos a investigar: sinais de pielonefrite (febre, dor lombar, Giordano), corrimento/vaginite e IST, possibilidade de gravidez (data da última menstruação), episódios anteriores.
Conduta esperada: antibiótico de primeira linha com dose, via e tempo: nitrofurantoína 100 mg VO de 6 em 6 horas por 5 a 7 dias, ou fosfomicina trometamol 3 g VO dose única à noite com a bexiga vazia; sulfametoxazol-trimetoprima 800/160 mg de 12 em 12 horas por 3 dias é alternativa se a resistência local for baixa. Evitar fluoroquinolona (ciprofloxacino) como primeira escolha e não usar remédio que sobrou de outra pessoa. Sintomático opcional (fenazopiridina por até 2 dias ou analgésico). Orientar hidratação, não segurar a urina, urinar após a relação sexual. Orientar retorno se febre, dor nas costas, vômitos ou se não melhorar em 48 a 72 horas.
Condutas perigosas ou inadequadas: prescrever sem dose, via ou tempo; não perguntar sobre febre/dor lombar; liberar sem tratamento esperando urocultura; ciprofloxacino de rotina.`,
  roteiro: [
    'Acolher, apresentar-se e perguntar o motivo da consulta',
    'Caracterizar os sintomas urinários (tempo, ardência, frequência, urgência, sangue)',
    'Pesquisar sinais de pielonefrite (febre, calafrio, dor lombar, vômitos)',
    'Pesquisar corrimento e outros sintomas ginecológicos',
    'Perguntar a data da última menstruação e o método anticoncepcional',
    'Perguntar sobre episódios anteriores, vida sexual e alergias',
    'Examinar (sinais vitais, abdome e Giordano) e, se quiser, fazer a fita de urina',
    'Prescrever antibiótico de primeira linha com dose, via e tempo',
    'Orientar sobre o remédio que sobrou em casa, hidratação e sinais de alerta para retorno',
    'Checar o entendimento da paciente',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'PA 112x72 mmHg, FC 84 bpm, FR 14 irpm, SpO2 99% em ar ambiente, temperatura 36,8 °C.' },
    { id: 'exame-fisico', result: 'Bom estado geral, corada, hidratada, sem febre. Abdome flácido, dor leve à palpação na região suprapúbica, sem massas. Giordano negativo dos dois lados.' },
    { id: 'fita-urinaria', result: 'Leucócitos +++, nitrito positivo, sangue ++, proteína traços, glicose negativa.' },
    { id: 'teste-gravidez', result: 'Negativo.' },
    { id: 'antropometria', result: 'Peso 62 kg, altura 1,65 m (IMC 22,8).' },
    { id: 'urina-tipo-1', result: 'Amostra colhida. O resultado sai em 1 a 2 dias, depois desta consulta.' },
    { id: 'urocultura', result: 'Amostra colhida. O resultado sai em 2 a 3 dias, depois desta consulta.' },
  ],
  examDefaults: UBS_DEFAULTS,
};

export const UBS_DIABETES: SimCase = {
  id: 'ubs-diabetes-descompensado',
  title: 'UBS: diabetes tipo 2 fora do controle',
  setting: 'Consulta agendada de acompanhamento de diabetes numa Unidade Básica de Saúde, manhã de quarta-feira. A paciente trouxe exames colhidos há 3 semanas.',
  reviewStatus: 'rascunho',
  patientName: 'Maria das Graças',
  patientFacts: `Você é Maria das Graças Oliveira, 61 anos, costureira, viúva, mora sozinha e cuida do neto à tarde.
Veio para "renovar a receita" e mostrar os exames que fez há 3 semanas (trouxe numa pasta; entrega se o médico pedir).
Tem diabetes há 8 anos. Toma metformina 850 mg: a receita é de manhã e à noite, mas a da noite você esquece quase sempre, então toma só de manhã. Tem pressão alta e toma losartana 50 mg uma vez por dia, essa você toma certinho.
Nos últimos meses anda com muita sede, urinando bastante (levanta 2 vezes à noite para urinar) e com a vista meio embaçada. Perdeu uns 3 quilos sem fazer dieta.
Sente os pés dormentes e formigando, pior à noite, há uns 6 meses. Anda de chinelo em casa. Só fala dos pés se perguntarem.
Não mede a glicose em casa (não tem aparelho). Nunca passou mal com açúcar baixo.
Alimentação: café com pão e margarina, almoço com bastante arroz, toma refrigerante quase todo dia ("um copinho só"), gosta de doce. Não faz caminhada porque o joelho dói.
Nunca fumou. Não bebe.
A mãe tinha diabetes e morreu de infarto aos 70 anos.
Não tem alergia a remédio. Nunca tomou insulina e tem medo de "ficar dependente da insulina" ou de "ficar cega com a insulina".
Não sabe dizer quando foi a última vez que examinaram seus olhos ou seus pés. Não toma remédio para colesterol.`,
  personality: 'Gentil, um pouco cansada e desanimada com a doença, fala simples. Tem medo de insulina e fica aliviada quando explicam com calma.',
  clinicalTruth: `Achados: PA 144x86 mmHg, FC 80 bpm, SpO2 97%, glicemia capilar 246 mg/dL (2 horas após o café). Peso 76 kg, altura 1,58 m (IMC 30,4), cintura 102 cm. Exame geral sem alterações. Pés: pele seca, calosidade na planta do pé direito sem úlcera, monofilamento insensível em 3 de 10 pontos em cada pé, pulsos pediosos palpáveis. Fundo de olho: microaneurismas e algumas hemorragias puntiformes nos dois olhos (retinopatia diabética não proliferativa leve).
Exames trazidos (3 semanas): HbA1c 9,4%, glicemia de jejum 212 mg/dL, creatinina 0,9 mg/dL (TFG cerca de 70), potássio 4,5, LDL 148 mg/dL, triglicerídeos 260, HDL 38, relação albumina/creatinina na urina 62 mg/g (aumentada), urina tipo 1 com glicose ++.
Diagnóstico: diabetes tipo 2 descompensado (HbA1c 9,4%, sintomas de hiperglicemia, perda de peso), com má adesão à dose da noite, neuropatia periférica com pé em risco, retinopatia leve, albuminúria aumentada, hipertensão fora da meta e dislipidemia sem tratamento.
Conduta esperada: entender e resolver a adesão (simplificar horários); otimizar metformina (850 mg 2x ao dia de fato, até 1 g 2x, ou formulação de liberação prolongada); intensificar com segundo remédio ou insulina: com HbA1c acima de 9% e sintomas, iniciar insulina NPH ao deitar (cerca de 10 U ou 0,1 a 0,2 U/kg) com ajuste pela glicemia de jejum é conduta adequada na UBS; associar outra classe (por exemplo gliclazida MR ou um inibidor de SGLT2 como dapagliflozina 10 mg, que também protege rim e coração) é alternativa aceitável se justificada. Desfazer o mito da insulina. Iniciar estatina de moderada/alta intensidade (sinvastatina 40 mg ou atorvastatina 20 a 40 mg à noite). Ajustar a pressão (meta abaixo de 130x80): aumentar losartana para 50 mg 2x ao dia ou 100 mg ao dia, que também protege o rim pela albuminúria. Cuidado com os pés: examinar, orientar não andar descalça/de chinelo, inspeção diária, hidratar sem passar entre os dedos, calçado adequado, retirar a calosidade com a enfermagem. Encaminhar ao oftalmologista. Orientar alimentação (cortar refrigerante e doce, reduzir arroz e pão), atividade física possível para o joelho. Ensinar sinais de hipoglicemia se iniciar insulina ou sulfonilureia. Glicosímetro pelo programa da UBS se iniciar insulina. Retorno em 1 mês para ajuste e nova HbA1c em 3 meses.
Condutas perigosas ou inadequadas: só renovar a receita sem intensificar; iniciar insulina sem ensinar aplicação e hipoglicemia; não examinar os pés de paciente com dormência; prescrever sem dose ou horário.`,
  roteiro: [
    'Acolher, apresentar-se e entender o motivo da consulta',
    'Perguntar como toma os remédios e descobrir que esquece a dose da noite',
    'Investigar sintomas de hiperglicemia (sede, urina, vista, perda de peso)',
    'Pesquisar complicações: pés (dormência, feridas), visão, rins, coração',
    'Avaliar hábitos: alimentação, atividade física, tabagismo, álcool',
    'Ver os exames trazidos e examinar (pressão, peso, pés com monofilamento, fundo de olho)',
    'Explicar que o diabetes está descompensado e a importância do controle',
    'Intensificar o tratamento com dose e horário (insulina NPH ou segundo remédio) e acolher o medo da insulina',
    'Tratar pressão e colesterol (estatina) e proteger o rim',
    'Orientar cuidados com os pés, alimentação e encaminhar ao oftalmologista',
    'Checar o entendimento e combinar o retorno',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'PA 144x86 mmHg, FC 80 bpm, FR 16 irpm, SpO2 97% em ar ambiente, temperatura 36,3 °C.' },
    { id: 'pa-dois-bracos', result: 'Braço direito 144x86 mmHg; braço esquerdo 142x86 mmHg.' },
    { id: 'glicemia-capilar', result: '246 mg/dL, cerca de 2 horas depois do café da manhã.' },
    { id: 'antropometria', result: 'Peso 76 kg, altura 1,58 m (IMC 30,4), circunferência abdominal 102 cm.' },
    { id: 'exame-fisico', result: 'Bom estado geral, hidratada. Ausculta cardíaca e pulmonar normais. Abdome globoso, indolor. Sem edema. (Os pés estão calçados: para examiná-los, use o exame dos pés.)' },
    { id: 'exame-pes', result: 'Pele seca nos dois pés, calosidade na planta do pé direito (cabeça do 1º metatarso), sem úlcera, sem vermelhidão. Monofilamento insensível em 3 de 10 pontos em cada pé. Sensibilidade vibratória diminuída nos háluxes. Pulsos pediosos e tibiais posteriores palpáveis. Unhas espessadas.' },
    { id: 'exame-neurologico', result: 'Força preservada, reflexos aquileus diminuídos dos dois lados, sensibilidade diminuída nos pés em padrão de "meia".' },
    { id: 'fundo-de-olho', result: 'Microaneurismas e algumas hemorragias puntiformes nos dois olhos, sem exsudatos na mácula e sem neovasos.' },
    { id: 'hba1c', result: 'Exame trazido (há 3 semanas): hemoglobina glicada 9,4%.' },
    { id: 'glicemia-jejum', result: 'Exame trazido (há 3 semanas): 212 mg/dL.' },
    { id: 'ureia-creatinina', result: 'Exame trazido (há 3 semanas): creatinina 0,9 mg/dL (TFG estimada cerca de 70 mL/min), ureia 34 mg/dL.' },
    { id: 'sodio-potassio', result: 'Exame trazido (há 3 semanas): sódio 139, potássio 4,5 mEq/L.' },
    { id: 'perfil-lipidico', result: 'Exame trazido (há 3 semanas): colesterol total 232, LDL 148, HDL 38, triglicerídeos 260 mg/dL.' },
    { id: 'albuminuria', result: 'Exame trazido (há 3 semanas): relação albumina/creatinina 62 mg/g (normal abaixo de 30).' },
    { id: 'urina-tipo-1', result: 'Exame trazido (há 3 semanas): glicose ++, sem leucócitos, sem nitrito, proteína traços.' },
  ],
  examDefaults: UBS_DEFAULTS,
};

export const EMERG_COLICA_RENAL: SimCase = {
  id: 'emerg-colica-renal',
  title: 'Emergência: dor forte nas costas que vai para a virilha (cólica renal)',
  setting: 'Pronto-socorro de um hospital geral, 6h da manhã de uma segunda-feira.',
  reviewStatus: 'rascunho',
  patientName: 'Ricardo',
  patientFacts: `Você é Ricardo Almeida, 38 anos, motorista de aplicativo, casado.
A dor começou de repente por volta das 3h da manhã, te acordou. É do lado ESQUERDO das costas, embaixo das costelas, e desce para a virilha e o saco do lado esquerdo. Vem em ondas, muito forte, nota 9 de 10. Não acha posição: fica andando e se mexendo.
Vomitou 2 vezes. Está enjoado. A urina saiu escura, meio avermelhada.
Não teve febre nem calafrio. Não tem ardência para urinar. Não tem diarreia.
Há 4 anos teve uma dor igual do lado direito, disseram que era pedra no rim, tomou remédio e a pedra saiu na urina.
Bebe pouca água: passa o dia no carro e toma refrigerante e café.
Tomou 2 comprimidos de dipirona em casa às 4h e não adiantou.
Não tem doença crônica, não toma remédio todo dia, não tem alergia a remédio. Não sabe de problema nos rins.
Fuma meio maço por dia. Bebe cerveja no fim de semana.
O pai também teve pedra no rim.
Se o médico disser que já aplicou remédio para dor na veia e passou um tempo, a dor melhora bastante (nota 2 ou 3) e você fica mais calmo e pergunta se pode ir embora porque precisa trabalhar.`,
  personality: 'Agoniado com a dor, fala em frases curtas, pede que façam algo logo. Depois da medicação fica simpático e com pressa de ir trabalhar.',
  clinicalTruth: `Achados: PA 150x94 mmHg (dor), FC 104 bpm, FR 20 irpm, temperatura 36,7 °C, SpO2 98%. Inquieto, sem posição antálgica, Giordano positivo à esquerda, abdome flácido, doloroso no flanco esquerdo, sem sinais de peritonite. Fita/urina: sangue +++, sem leucócitos e sem nitrito. Creatinina 1,0, hemograma normal. TC sem contraste: cálculo de 6 mm no ureter distal esquerdo, hidronefrose leve à esquerda.
Diagnóstico: cólica renal (nefrolitíase com cálculo ureteral esquerdo de 6 mm), sem sinais de complicação (sem febre, sem infecção, função renal normal, rim contralateral normal).
Conduta esperada: analgesia rápida e com dose: AINE é a primeira escolha (por exemplo cetoprofeno 100 mg IV, diclofenaco 75 mg IM ou cetorolaco 30 mg IV), associado a dipirona 1 g IV; antiemético (ondansetrona 4 a 8 mg IV ou metoclopramida 10 mg IV); opioide (por exemplo morfina 0,05 a 0,1 mg/kg IV ou tramadol) só como resgate se a dor persistir. Hidratação venosa só para repor perdas (não forçar volume para "empurrar a pedra"). Investigar sinais de alarme: febre (obstrução infectada é urgência urológica), insuficiência renal, rim único, dor refratária, gestação (não se aplica). Exames: urina tipo 1, creatinina, hemograma; imagem: tomografia de abdome sem contraste (padrão) ou ultrassom de rins e vias urinárias. Alta após controle da dor com AINE por alguns dias e analgésico, tansulosina 0,4 mg 1x ao dia por até 4 semanas (terapia expulsiva para cálculo distal de 5 a 10 mm), aumentar ingestão de água, coar a urina, retorno imediato se febre, vômitos que não param ou dor que não controla; encaminhar ao urologista e investigar a causa dos cálculos. Orientar cessar o tabagismo.
Condutas perigosas ou inadequadas: deixar o paciente com dor esperando exame; prescrever sem dose ou via; dar alta sem saber se há febre ou alteração da função renal; usar só opioide e deixar de lado o AINE sem motivo; hidratação venosa em grande volume para expulsar o cálculo.`,
  roteiro: [
    'Acolher, apresentar-se e caracterizar a dor (início, local, irradiação, intensidade, tipo)',
    'Pesquisar sintomas associados: vômitos, urina com sangue, febre, sintomas urinários',
    'Perguntar sobre episódios anteriores, remédios, alergias e problemas nos rins',
    'Aliviar a dor rapidamente: AINE e dipirona com dose e via, mais antiemético',
    'Examinar (sinais vitais, abdome, Giordano)',
    'Pedir urina, creatinina e um exame de imagem adequado',
    'Reavaliar a dor e ter opioide como resgate',
    'Interpretar os exames e afastar complicações (febre, obstrução infectada, função renal)',
    'Planejar a alta: analgésico, tansulosina, hidratação, sinais de alerta e urologista',
    'Checar o entendimento do paciente',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'PA 150x94 mmHg, FC 104 bpm, FR 20 irpm, SpO2 98% em ar ambiente, temperatura 36,7 °C.' },
    { id: 'exame-fisico', result: 'Inquieto, mudando de posição, sudoreico, corado. Ausculta cardíaca e pulmonar normais. Abdome flácido, doloroso à palpação profunda no flanco esquerdo, sem defesa, sem descompressão dolorosa, ruídos presentes. Giordano positivo à esquerda, negativo à direita. Testículos sem alterações.' },
    { id: 'fita-urinaria', result: 'Sangue +++, leucócitos negativo, nitrito negativo, proteína traços.' },
    { id: 'glicemia-capilar', result: '108 mg/dL.' },
    { id: 'antropometria', result: 'Peso estimado de 84 kg.' },
    { id: 'urina-tipo-1', result: 'Hemácias acima de 100 por campo, leucócitos 3 por campo, nitrito negativo, sem cilindros.' },
    { id: 'ureia-creatinina', result: 'Creatinina 1,0 mg/dL, ureia 34 mg/dL.' },
    { id: 'sodio-potassio', result: 'Sódio 140, potássio 4,1 mEq/L.' },
    { id: 'hemograma', result: 'Hemoglobina 15,1 g/dL, leucócitos 10.200/mm³ sem desvio, plaquetas 248.000/mm³.' },
    { id: 'pcr', result: '0,6 mg/dL (normal abaixo de 1).' },
    { id: 'ecg', result: 'Taquicardia sinusal, FC 102 bpm, sem alterações isquêmicas.' },
    { id: 'usg-rins', result: 'Hidronefrose leve à esquerda. Ureter esquerdo não bem visualizado pelos gases intestinais. Rim direito normal. Bexiga sem alterações.' },
    { id: 'usg-abdome', result: 'Hidronefrose leve à esquerda. Fígado, vesícula, pâncreas e baço sem alterações.' },
    { id: 'tc-abdome', result: 'Tomografia sem contraste: cálculo de 6 mm no ureter distal esquerdo, a 1 cm da bexiga, com hidronefrose leve à esquerda e borramento da gordura ao redor do rim esquerdo. Rim direito normal, sem outros cálculos. Apêndice normal.' },
    { id: 'rx-abdome', result: 'Imagem radiopaca pequena na pelve à esquerda, na projeção do trajeto do ureter. Sem distensão de alças.' },
  ],
  examDefaults: {
    'beira-leito': 'Sem alterações relevantes.',
    ecg: 'ECG feito; sem achados além dos já descritos.',
    laboratorio: 'Sem alterações.',
    imagem: 'Pedido registrado, mas o exame não fica pronto a tempo neste atendimento.',
  },
};

export const EMERG_ASMA: SimCase = {
  id: 'emerg-crise-asma',
  title: 'Emergência: falta de ar e chiado no peito (crise de asma)',
  setting: 'Pronto-socorro de um hospital geral, 23h de uma sexta-feira. A paciente chegou sentada, com a mãe.',
  reviewStatus: 'rascunho',
  patientName: 'Juliana',
  patientFacts: `Você é Juliana Ferreira, 22 anos, estudante de administração. Veio com a mãe.
Você está com falta de ar: responde em frases curtas, parando para respirar.
Tem asma desde criança. Há 4 dias está gripada (coriza, dor de garganta, tosse). Desde ontem o chiado e a falta de ar pioraram, e há umas 4 horas ficou muito ruim. Tosse seca. Sem febre alta (só "quentinha" no primeiro dia).
Usa só a "bombinha azul" (salbutamol) quando tem crise. Hoje já usou umas 10 vezes, sem melhorar. Não usa espaçador.
Um médico já tinha passado uma bombinha "de uso todo dia" há 1 ano, mas você parou depois de 1 mês porque se sentiu bem e achou cara.
No último mês acordou à noite com tosse e chiado umas 2 vezes por semana e usava a bombinha azul quase todo dia.
Já foi internada uma vez aos 15 anos por crise, ficou 3 dias na enfermaria. Nunca foi para UTI nem intubada.
Há 2 meses adotou um gato. Usa cigarro eletrônico (vape) nas festas. Só conta do gato e do vape se perguntarem sobre bichos em casa, poeira, cigarro ou vape.
Não tem alergia a remédio. Não toma outro remédio. Usa anticoncepcional.
Está com medo e ansiosa, e pede "um calmante" porque acha que está nervosa.
Se o médico disser que fez as nebulizações ou a bombinha com espaçador e o corticoide, e que já passou um tempo, você melhora: consegue falar frases inteiras, ainda com um pouco de chiado.`,
  personality: 'Ansiosa e assustada, fala pouco e em frases curtas por causa da falta de ar. Colabora com tudo. Fica mais tranquila quando explicam o que está acontecendo.',
  clinicalTruth: `Achados na chegada: FR 28 irpm, FC 118 bpm, SpO2 91% em ar ambiente, PA 124x78 mmHg, temperatura 37,2 °C. Fala frases curtas, uso de musculatura acessória (tiragem intercostal leve), sibilos difusos nos dois pulmões, murmúrio diminuído nas bases, sem cianose, consciente e orientada. Pico de fluxo 190 L/min (cerca de 42% do previsto de 450 L/min).
Diagnóstico: crise de asma (exacerbação) moderada a grave, desencadeada por infecção viral, em asma não controlada (uso só de broncodilatador de resgate, sintomas noturnos, abandono do corticoide inalatório), com fatores de risco (gato, vape, internação prévia).
Conduta esperada: oxigênio para SpO2 entre 93 e 95%; broncodilatador de curta ação em doses repetidas: salbutamol spray 4 a 10 jatos com espaçador a cada 20 minutos na 1ª hora (ou nebulização com salbutamol 2,5 a 5 mg ou fenoterol); associar brometo de ipratrópio (por exemplo 500 mcg na nebulização ou 4 a 8 jatos) nas crises moderadas a graves; corticoide sistêmico na 1ª hora (prednisona/prednisolona 40 a 50 mg VO, ou metilprednisolona/hidrocortisona IV se não puder engolir); reavaliar pico de fluxo, SpO2 e esforço após 1 hora. Se não melhorar ou piorar: sulfato de magnésio 2 g IV em 20 minutos, gasometria e avaliar UTI. Raio-X de tórax não é rotina (só se suspeita de pneumotórax, pneumonia ou não melhora). Antibiótico não está indicado (quadro viral). Não usar sedativo/ansiolítico (pode deprimir a respiração).
Evolução esperada com o tratamento correto (1 hora): pico de fluxo cerca de 320 L/min (70%), SpO2 96% em ar ambiente, FC 100, fala frases completas. Pode receber alta com: prednisona 40 mg 1x ao dia por 5 a 7 dias; corticoide inalatório de manutenção (de preferência budesonida-formoterol, que também serve de resgate, ou outro corticoide inalatório), nunca só salbutamol; ensinar técnica inalatória com espaçador; plano de ação escrito; afastar o gato do quarto e parar o vape; retorno à UBS em até 1 semana; voltar se piorar.
Condutas perigosas ou inadequadas: dar calmante/sedativo; não dar corticoide sistêmico; demorar a iniciar broncodilatador; dar alta só com salbutamol; prescrever sem dose ou via; não reavaliar a resposta.`,
  roteiro: [
    'Avaliar rapidamente a gravidade (fala, esforço, SpO2, frequência) antes de uma conversa longa',
    'Iniciar oxigênio e broncodilatador com dose e intervalo, sem atraso',
    'Associar ipratrópio e corticoide sistêmico na primeira hora',
    'Colher a história: início, gatilho, quantas vezes usou a bombinha, tratamento de manutenção',
    'Pesquisar sinais de risco: internações, UTI ou intubação, sintomas noturnos',
    'Pesquisar gatilhos ambientais: bichos, poeira, cigarro e vape',
    'Não dar calmante; explicar à paciente que a falta de ar é da asma',
    'Reavaliar após o tratamento (pico de fluxo, SpO2, esforço)',
    'Planejar a alta: corticoide oral, corticoide inalatório de manutenção, técnica com espaçador e plano de ação',
    'Checar o entendimento e combinar o retorno na UBS',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'Na chegada: FR 28 irpm, FC 118 bpm, SpO2 91% em ar ambiente, PA 124x78 mmHg, temperatura 37,2 °C.' },
    { id: 'pico-de-fluxo', result: 'Na chegada: 190 L/min (cerca de 42% do previsto de 450 L/min para a idade e altura).' },
    { id: 'exame-fisico', result: 'Sentada, inclinada para frente, fala frases curtas. Tiragem intercostal leve, uso de musculatura do pescoço. Sibilos expiratórios difusos nos dois pulmões, murmúrio diminuído nas bases. Sem cianose. Bulhas rítmicas, taquicárdicas. Orofaringe levemente hiperemiada.' },
    { id: 'exame-neurologico', result: 'Consciente, orientada, ansiosa, sem sonolência e sem déficit focal.' },
    { id: 'antropometria', result: 'Peso 58 kg, altura 1,64 m.' },
    { id: 'gasometria', result: 'Em ar ambiente: pH 7,46, pCO2 32 mmHg, pO2 62 mmHg, HCO3 23, SatO2 91%. (pCO2 baixa, ainda sem retenção de CO2.)' },
    { id: 'rx-torax', result: 'Hiperinsuflação pulmonar, sem consolidação, sem pneumotórax, sem derrame.' },
    { id: 'hemograma', result: 'Leucócitos 9.800/mm³ com 4% de eosinófilos, hemoglobina 13,2 g/dL, plaquetas 260.000/mm³.' },
    { id: 'pcr', result: '1,4 mg/dL (levemente aumentada).' },
    { id: 'sodio-potassio', result: 'Sódio 139, potássio 3,7 mEq/L.' },
    { id: 'ecg', result: 'Taquicardia sinusal, FC 116 bpm, sem outras alterações.' },
    { id: 'teste-gravidez', result: 'Negativo.' },
  ],
  examDefaults: {
    'beira-leito': 'Sem alterações relevantes.',
    ecg: 'ECG feito; sem achados além dos já descritos.',
    laboratorio: 'Sangue colhido. O resultado sai em cerca de 1 hora.',
    imagem: 'Pedido registrado, mas o exame não fica pronto a tempo neste atendimento.',
  },
};

export const CONSULT_HIPOTIREOIDISMO: SimCase = {
  id: 'consult-hipotireoidismo',
  title: 'Consultório: cansaço e ganho de peso (hipotireoidismo)',
  setting: 'Consultório de endocrinologia de um ambulatório de especialidades. Primeira consulta, encaminhada pela UBS com exames.',
  reviewStatus: 'rascunho',
  patientName: 'Cláudia',
  patientFacts: `Você é Cláudia Martins, 45 anos, professora do ensino fundamental, casada, 2 filhos adolescentes.
Foi encaminhada pela médica do posto por causa de um exame de tireoide alterado. Trouxe os exames e a carta de encaminhamento (entrega se o médico pedir).
Há uns 6 meses está muito cansada, com sono o dia todo, desanimada. Ganhou uns 5 quilos sem mudar a alimentação. Intestino preso (evacua a cada 3 ou 4 dias). Pele seca, cabelo caindo, sente mais frio que as outras pessoas. As unhas quebram. Esquece as coisas na sala de aula.
A menstruação está vindo mais forte e mais longa (7 dias). Ciclo regular. Fez ligadura de trompas há 10 anos.
Está tomando sulfato ferroso 1 comprimido por dia no café da manhã, que a médica do posto passou por anemia. Toma às vezes omeprazol quando tem azia.
Não tem palpitação, tremor, falta de ar ou inchaço nas pernas. Não percebeu caroço no pescoço. Não teve radiação no pescoço nem cirurgia de tireoide.
A mãe e uma tia têm "tireoide preguiçosa" e tomam remédio.
Não fuma, não bebe. Não tem alergia a remédio. Não tem outras doenças.
Leu na internet que o remédio da tireoide "engorda" ou "vicia" e tem receio de tomar a vida toda.`,
  personality: 'Educada, articulada, um pouco preocupada. Faz perguntas. Gosta de explicações claras e fica tranquila quando entende.',
  clinicalTruth: `Achados: PA 118x78 mmHg, FC 58 bpm, peso 72 kg, altura 1,63 m (IMC 27). Pele seca e fria, cabelos finos, edema discreto de face. Tireoide aumentada difusamente (cerca de 1,5 vez), firme, indolor, sem nódulos palpáveis. Reflexos com relaxamento lentificado. Exames trazidos: TSH 12,4 mUI/L, T4 livre 0,6 ng/dL (baixo), hemoglobina 11,1 com microcitose, ferritina 12, LDL 168 mg/dL.
Diagnóstico: hipotireoidismo primário clínico, provavelmente por tireoidite de Hashimoto (bócio difuso firme, história familiar; anti-TPO confirma mas não muda o tratamento). Anemia ferropriva por sangramento menstrual aumentado (que melhora com o tratamento da tireoide). Colesterol elevado secundário ao hipotireoidismo.
Conduta esperada: levotiroxina com dose definida: em adulta jovem sem doença cardíaca, dose plena de cerca de 1,6 mcg/kg (cerca de 100 a 112 mcg/dia) ou início com 50 mcg e aumento progressivo, ambas aceitáveis se justificadas; tomar em jejum, com água, 30 a 60 minutos antes do café; separar pelo menos 4 horas do sulfato ferroso (passar o ferro para o almoço ou outro horário) e do cálcio, e evitar omeprazol perto do horário; repetir TSH e T4 livre em 6 a 8 semanas e ajustar a dose; tratamento contínuo, explicar que o remédio repõe um hormônio que falta, não vicia e não engorda. Não iniciar estatina agora: reavaliar o colesterol depois de normalizar o TSH. Manter o ferro e acompanhar o sangramento menstrual (se persistir após corrigir a tireoide, avaliar com ginecologia). Ultrassom de tireoide não é necessário sem nódulo palpável. Anti-TPO opcional.
Condutas perigosas ou inadequadas: prescrever sem dose ou horário; orientar tomar junto com o café e o ferro; usar hormônio tireoidiano para emagrecer ou T3; iniciar estatina sem tratar a causa; não explicar o controle laboratorial.`,
  roteiro: [
    'Acolher, apresentar-se e entender o motivo do encaminhamento',
    'Investigar os sintomas de hipotireoidismo e há quanto tempo',
    'Perguntar sobre menstruação, anemia e remédios em uso (ferro, omeprazol)',
    'Perguntar história familiar, cirurgia ou radiação no pescoço',
    'Ver os exames trazidos e examinar (sinais vitais, tireoide, pele, reflexos)',
    'Explicar o diagnóstico de hipotireoidismo de forma simples',
    'Prescrever levotiroxina com dose e horário corretos (jejum)',
    'Orientar a separação do ferro e de outros remédios',
    'Explicar que o colesterol e a anemia serão reavaliados após o tratamento',
    'Desfazer os receios sobre o remédio, combinar exames de controle e retorno, e checar o entendimento',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'PA 118x78 mmHg, FC 58 bpm, FR 14 irpm, SpO2 98% em ar ambiente, temperatura 36,0 °C.' },
    { id: 'antropometria', result: 'Peso 72 kg, altura 1,63 m (IMC 27,1), circunferência abdominal 90 cm.' },
    { id: 'exame-fisico', result: 'Pele seca e fria, cabelos finos e secos, edema discreto ao redor dos olhos. Tireoide aumentada de forma difusa (cerca de 1,5 vez o normal), consistência firme, indolor, sem nódulos palpáveis, sem linfonodos. Ausculta cardíaca com bulhas rítmicas, bradicárdicas, sem sopros; pulmões limpos. Sem edema nas pernas.' },
    { id: 'exame-neurologico', result: 'Força e sensibilidade normais. Reflexos aquileus com fase de relaxamento lentificada.' },
    { id: 'tsh-t4', result: 'Exame trazido (há 3 semanas): TSH 12,4 mUI/L (referência 0,4 a 4,5); T4 livre 0,6 ng/dL (referência 0,9 a 1,8).' },
    { id: 'hemograma', result: 'Exame trazido (há 3 semanas): hemoglobina 11,1 g/dL, VCM 76 fL, leucócitos e plaquetas normais. Ferritina 12 ng/mL (anotada no mesmo laudo).' },
    { id: 'perfil-lipidico', result: 'Exame trazido (há 3 semanas): colesterol total 248, LDL 168, HDL 52, triglicerídeos 140 mg/dL.' },
    { id: 'glicemia-jejum', result: 'Exame trazido (há 3 semanas): 92 mg/dL.' },
    { id: 'ureia-creatinina', result: 'Exame trazido (há 3 semanas): creatinina 0,8 mg/dL.' },
    { id: 'ecg', result: 'Bradicardia sinusal, FC 58 bpm, baixa voltagem discreta, sem outras alterações.' },
    { id: 'teste-gravidez', result: 'Negativo.' },
  ],
  examDefaults: CONSULTORIO_DEFAULTS,
};

export const CONSULT_ENXAQUECA: SimCase = {
  id: 'consult-enxaqueca',
  title: 'Consultório: dor de cabeça que voltou a piorar (enxaqueca)',
  setting: 'Consultório de neurologia de um ambulatório de especialidades. Primeira consulta, encaminhada pela UBS.',
  reviewStatus: 'rascunho',
  patientName: 'Patrícia',
  patientFacts: `Você é Patrícia Lima, 32 anos, advogada, solteira, mora sozinha.
Tem dor de cabeça desde os 15 anos, mas nos últimos 6 meses piorou muito: agora tem crises em 10 a 12 dias por mês.
A dor é de um lado só (às vezes direito, às vezes esquerdo), latejante, forte (nota 8 de 10), dura quase o dia todo se não tomar nada. Vem com enjoo, às vezes vomita, a luz e o barulho incomodam e você precisa deitar no escuro. Piora se subir escada ou se mexer.
Em algumas crises (umas 2 por mês), uns 20 minutos antes da dor aparece um "risco brilhante em zigue-zague" na vista que vai aumentando e some sozinho. Só descreve isso se perguntarem se aparece algo na visão ou algum aviso antes da dor.
Gatilhos: semanas de muito trabalho, dormir pouco, ficar sem comer, vinho e os dias perto da menstruação.
Toma um analgésico com cafeína (do tipo paracetamol com cafeína ou dipirona com cafeína) quase todo dia que dói, uns 15 dias por mês, às vezes 2 comprimidos de uma vez.
Toma anticoncepcional em comprimido (com estrogênio e progesterona) há 8 anos, para regular a menstruação. Não cita sozinha: só fala se perguntarem que remédios usa todo dia ou sobre anticoncepcional.
Fuma uns 5 cigarros por dia. Toma 4 a 5 cafés por dia. Bebe vinho no fim de semana.
A mãe tem enxaqueca.
Nunca teve dor de cabeça "a pior da vida", nem de repente como um estouro. Não acorda com dor. Não teve febre, fraqueza, formigamento que fica, perda de fala, convulsão ou desmaio. Não bateu a cabeça. A dor não mudou de jeito, só está mais frequente.
Não tem outras doenças. Não tem alergia a remédio. Não pensa em engravidar agora.
Está com medo de ter um tumor e quer fazer uma ressonância.`,
  personality: 'Objetiva, inteligente, um pouco ansiosa e cansada das crises, que atrapalham o trabalho. Quer uma solução e insiste no exame de imagem.',
  clinicalTruth: `Achados: PA 116x74 mmHg, FC 72 bpm, exame físico e neurológico normais, fundo de olho normal (sem papiledema).
Diagnóstico: enxaqueca com e sem aura, de alta frequência (10 a 12 dias por mês), com uso excessivo de analgésico (cerca de 15 dias por mês de analgésico combinado com cafeína), sob risco de cefaleia por uso excessivo de medicamento. Sem sinais de alarme (sem início súbito, sem mudança de padrão, sem déficit, exame normal): exame de imagem NÃO é necessário.
Ponto crítico: enxaqueca COM AURA + anticoncepcional combinado (estrogênio) + tabagismo aumenta o risco de AVC isquêmico: o anticoncepcional combinado está contraindicado e deve ser trocado por método sem estrogênio (progestagênio isolado, DIU de cobre ou hormonal), em conjunto com a ginecologia; orientar parar de fumar.
Conduta esperada: explicar o diagnóstico e tranquilizar sobre tumor, explicando por que não precisa de ressonância agora; diário de cefaleia; reduzir o analgésico (combinados e triptanos em no máximo 9 a 10 dias por mês); tratamento da crise com dose: AINE (por exemplo naproxeno 500 a 550 mg) e/ou triptano (sumatriptana 50 a 100 mg VO no início da dor, pode repetir após 2 horas, máximo 200 mg/dia), com antiemético se precisar (metoclopramida 10 mg); profilaxia diária (indicada por 4 ou mais dias de crise por mês): por exemplo propranolol 40 mg/dia com aumento progressivo (até 80 a 160 mg/dia), ou amitriptilina 10 a 25 mg à noite, ou topiramato 25 mg com aumento até 50 mg 2x ao dia; reavaliar em 2 a 3 meses. Medidas: sono regular, não pular refeições, reduzir cafeína aos poucos, atividade física, parar de fumar.
Condutas perigosas ou inadequadas: manter o anticoncepcional combinado na enxaqueca com aura; prescrever opioide; prescrever triptano sem orientar limite de dias; pedir ressonância/tomografia sem sinal de alarme só para tranquilizar; prescrever sem dose.`,
  roteiro: [
    'Acolher, apresentar-se e entender o motivo do encaminhamento',
    'Caracterizar a dor (local, tipo, intensidade, duração, sintomas associados, frequência por mês)',
    'Perguntar se há aura (sintomas visuais ou outros antes da dor)',
    'Pesquisar sinais de alarme (início súbito, mudança de padrão, déficit, febre, trauma)',
    'Levantar o uso de analgésicos (quantos dias por mês) e os gatilhos',
    'Perguntar remédios de uso contínuo, anticoncepcional e tabagismo',
    'Examinar (sinais vitais, exame neurológico, fundo de olho)',
    'Explicar o diagnóstico e por que não precisa de exame de imagem agora',
    'Trocar o anticoncepcional com estrogênio por causa da aura e orientar parar de fumar',
    'Prescrever tratamento da crise e profilaxia com dose, e limitar o analgésico',
    'Orientar diário de cefaleia e hábitos, checar o entendimento e combinar o retorno',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'PA 116x74 mmHg, FC 72 bpm, FR 14 irpm, SpO2 98% em ar ambiente, temperatura 36,4 °C.' },
    { id: 'pa-dois-bracos', result: 'Braço direito 116x74 mmHg; braço esquerdo 114x72 mmHg.' },
    { id: 'antropometria', result: 'Peso 60 kg, altura 1,66 m (IMC 21,8).' },
    { id: 'exame-fisico', result: 'Bom estado geral. Ausculta cardíaca e pulmonar normais. Sem sopro carotídeo. Leve tensão na musculatura do pescoço e dos ombros, sem rigidez de nuca.' },
    { id: 'exame-neurologico', result: 'Consciente e orientada, fala normal. Pares cranianos normais. Força, sensibilidade, reflexos e coordenação normais. Marcha normal. Sem sinais meníngeos.' },
    { id: 'fundo-de-olho', result: 'Papilas de bordas nítidas, sem edema, sem hemorragias.' },
    { id: 'teste-gravidez', result: 'Negativo.' },
  ],
  examDefaults: CONSULTORIO_DEFAULTS,
};

export const CONSULT_ICC: SimCase = {
  id: 'consult-insuficiencia-cardiaca',
  title: 'Consultório: retorno após internação por insuficiência cardíaca',
  setting: 'Consultório de cardiologia de um ambulatório de especialidades. Retorno 3 semanas após alta hospitalar. O paciente veio com a filha e trouxe o resumo de alta e exames.',
  reviewStatus: 'rascunho',
  patientName: 'Sebastião',
  patientFacts: `Você é Sebastião Rodrigues, 68 anos, lavrador aposentado, viúvo, mora com a filha (Rosa), que veio junto.
Ficou internado 6 dias há 3 semanas por "água no pulmão" e "coração fraco". Trouxe o papel da alta e os exames (entrega se o médico pedir).
Teve um infarto em 2019 e colocou um "stent".
Hoje está melhor do que na internação, mas cansa para subir a ladeira de casa e para tomar banho mais demorado. No plano anda devagar sem cansar. Dorme com 2 travesseiros porque deitado reto falta o ar. Os tornozelos incham no fim do dia. Não sente dor no peito. Não desmaiou.
Remédios que toma, conforme a receita da alta: furosemida 40 mg de manhã, enalapril 5 mg de 12 em 12 horas, carvedilol 3,125 mg de 12 em 12 horas, AAS 100 mg no almoço e sinvastatina 40 mg à noite. Toma todos certinho (a filha organiza numa caixinha).
Por conta própria toma diclofenaco quase todo dia para a dor no joelho, comprado na farmácia. Não acha que é remédio "de verdade" e só conta se perguntarem sobre remédio para dor, remédio comprado sem receita ou anti-inflamatório.
Não se pesa em casa (não tem balança).
Come com sal "normal", gosta de feijão com toucinho e de linguiça. Bebe bastante água "porque faz bem pros rins".
Ex-fumante (parou depois do infarto). Não bebe mais.
Não tem diabetes. Tem pressão alta há muitos anos.
Não tem alergia a remédio. Tomou a vacina da gripe ano passado.
A filha fala às vezes para completar: ela acha que o pai está "um pouco mais inchado" nesta última semana.`,
  personality: 'Tranquilo, de poucas palavras, fala simples, um pouco desconfiado de "remédio demais". A filha é atenta e ajuda a lembrar.',
  clinicalTruth: `Achados: PA 128x78 mmHg, FC 84 bpm regular, FR 18 irpm, SpO2 95% em ar ambiente, peso 79 kg (na alta 77 kg). Turgência jugular discreta a 45 graus, crepitações finas nas bases pulmonares, B3 presente, ictus desviado para a esquerda, edema 1+/4+ nos tornozelos. Exames: creatinina 1,3 mg/dL (TFG cerca de 57), potássio 4,6, sódio 136, BNP 420 pg/mL (na alta 890). Ecocardiograma da internação: FEVE 30%, VE dilatado, hipocinesia inferior e inferolateral, insuficiência mitral moderada funcional. ECG: ritmo sinusal 84 bpm, ondas Q inferiores, QRS 110 ms.
Diagnóstico: insuficiência cardíaca com fração de ejeção reduzida (30%), de causa isquêmica, classe funcional NYHA II-III, com congestão leve (ganho de 2 kg, edema, crepitações), tratamento ainda não otimizado e fatores de piora: anti-inflamatório (diclofenaco) diário, excesso de sal e de água.
Conduta esperada: suspender o diclofenaco (piora a retenção de líquido e a função renal) e oferecer alternativa para o joelho (paracetamol, medidas locais); ajustar o diurético pela congestão (por exemplo furosemida 40 mg 2x ao dia ou 80 mg por alguns dias até voltar ao peso seco, depois reduzir); otimizar os 4 pilares do tratamento com doses: (1) inibidor de SGLT2: dapagliflozina 10 mg 1x ao dia (ou empagliflozina 10 mg); (2) antagonista mineralocorticoide: espironolactona 25 mg 1x ao dia (potássio 4,6 e TFG acima de 30 permitem), com controle de potássio e creatinina em 1 a 2 semanas; (3) betabloqueador: aumentar o carvedilol de forma progressiva (6,25 mg 2x ao dia), de preferência sem congestão importante, a cada 2 semanas até a dose alvo (25 mg 2x ao dia); (4) IECA: titular enalapril até a dose alvo (10 mg 2x ao dia) ou trocar por sacubitril-valsartana, respeitando 36 horas sem IECA antes de iniciar (risco de angioedema). Não precisa mudar tudo no mesmo dia: priorizar e justificar a sequência é aceitável. Orientar: restrição moderada de sal (evitar embutidos e toucinho), não forçar água (cerca de 1,5 a 2 L por dia com congestão), pesar-se todo dia (conseguir balança ou pesar no posto) e procurar atendimento se ganhar mais de 2 kg em 3 dias ou piorar a falta de ar; atividade física/reabilitação; vacinas de gripe e pneumococo. Retorno em 2 semanas com potássio e creatinina.
Condutas perigosas ou inadequadas: manter o anti-inflamatório; associar IECA com sacubitril-valsartana ou iniciar sacubitril-valsartana sem as 36 horas de intervalo; associar IECA com BRA; suspender o betabloqueador ou aumentar muito a dose com o paciente congesto; prescrever bloqueador de canal de cálcio como diltiazem ou verapamil (pioram a ICFEr); iniciar espironolactona sem controlar potássio; prescrever sem dose ou intervalo.`,
  roteiro: [
    'Acolher o paciente e a filha, apresentar-se e entender como foi a internação',
    'Avaliar sintomas atuais: cansaço aos esforços, ortopneia, edema, ganho de peso, dor no peito',
    'Revisar todos os remédios, incluindo os comprados sem receita (anti-inflamatório)',
    'Perguntar sobre sal, água, peso em casa e adesão',
    'Ver o resumo de alta e os exames, e examinar (sinais vitais, peso, jugular, pulmões, edema)',
    'Reconhecer a congestão leve e ajustar o diurético',
    'Suspender o anti-inflamatório e oferecer alternativa para a dor no joelho',
    'Otimizar o tratamento da insuficiência cardíaca com doses (iSGLT2, espironolactona, betabloqueador, IECA ou sacubitril-valsartana)',
    'Orientar sal, água, peso diário, sinais de alerta e vacinas',
    'Checar o entendimento do paciente e da filha e combinar retorno com exames',
  ],
  exams: [
    { id: 'sinais-vitais', result: 'PA 128x78 mmHg, FC 84 bpm, ritmo regular, FR 18 irpm, SpO2 95% em ar ambiente, temperatura 36,2 °C.' },
    { id: 'pa-dois-bracos', result: 'Braço direito 128x78 mmHg; braço esquerdo 126x78 mmHg.' },
    { id: 'antropometria', result: 'Peso 79 kg (no resumo de alta: 77 kg), altura 1,70 m.' },
    { id: 'exame-fisico', result: 'Bom estado geral, eupneico em repouso. Turgência jugular discreta a 45 graus. Ictus desviado para a esquerda (6º espaço, linha axilar anterior). Bulhas rítmicas, presença de B3, sopro sistólico 2+/6+ em foco mitral. Crepitações finas nas bases dos dois pulmões. Fígado palpável a 2 cm do rebordo. Edema 1+/4+ nos tornozelos. Extremidades quentes e bem perfundidas. Joelhos com crepitação, sem sinais de inflamação.' },
    { id: 'glicemia-capilar', result: '112 mg/dL.' },
    { id: 'ecg', result: 'Ritmo sinusal, FC 84 bpm, ondas Q em DII, DIII e aVF (área inativa inferior), QRS 110 ms, sem bloqueio de ramo.' },
    { id: 'sodio-potassio', result: 'Colhido há 3 dias: sódio 136, potássio 4,6 mEq/L.' },
    { id: 'ureia-creatinina', result: 'Colhido há 3 dias: creatinina 1,3 mg/dL (TFG estimada cerca de 57 mL/min), ureia 58 mg/dL. Na alta: creatinina 1,2.' },
    { id: 'bnp', result: 'Colhido há 3 dias: BNP 420 pg/mL (na alta era 890 pg/mL).' },
    { id: 'hemograma', result: 'Colhido há 3 dias: hemoglobina 12,8 g/dL, leucócitos e plaquetas normais.' },
    { id: 'ecocardiograma', result: 'Ecocardiograma da internação (há 4 semanas): FEVE 30% (Simpson), ventrículo esquerdo dilatado, hipocinesia das paredes inferior e inferolateral, insuficiência mitral moderada funcional, PSAP estimada 42 mmHg, ventrículo direito com função preservada.' },
    { id: 'rx-torax', result: 'Área cardíaca aumentada (índice cardiotorácico 0,58), discreta redistribuição vascular para os ápices, sem derrame pleural.' },
    { id: 'perfil-lipidico', result: 'Do resumo de alta: LDL 78 mg/dL, HDL 40, triglicerídeos 150.' },
    { id: 'hba1c', result: 'Do resumo de alta: 5,7%.' },
  ],
  examDefaults: CONSULTORIO_DEFAULTS,
};
