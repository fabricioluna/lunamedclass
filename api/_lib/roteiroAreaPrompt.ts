// Textos da IA por área do roteiro (igual às áreas de utils/roteiroArea.ts). Fica aqui, e não em
// utils/, porque as funções do servidor só importam de api/.

export type PromptArea = 'anatomia' | 'histologia';

export const parsePromptArea = (value: unknown): PromptArea => (value === 'histologia' ? 'histologia' : 'anatomia');

export const AREA_PROMPTS: Record<PromptArea, {
  subject: string; // "ANATOMIA HUMANA"
  itemsKind: string; // o que o aluno identifica
  material: string; // onde
  sectionExample: string;
  itemExample: string;
  references: string;
  questionExamples: string;
  hintTypesExample: string;
}> = {
  anatomia: {
    subject: 'ANATOMIA HUMANA',
    itemsKind: 'ESTRUTURAS ANATÔMICAS',
    material: 'nas peças anatômicas',
    sectionExample: '"Pelve", "Coxa", "Perna e pé"',
    itemExample: '"Espinha ilíaca anterossuperior"',
    references: 'Moore, Netter, Gray',
    questionExamples: '"Qual acidente ósseo está indicado?", "Qual músculo está indicado?"',
    hintTypesExample: 'Origem, Inserção, Ação, Inervação, Localização, Relações, Função, Vascularização, Correlação clínica',
  },
  histologia: {
    subject: 'HISTOLOGIA HUMANA',
    itemsKind: 'ESTRUTURAS HISTOLÓGICAS (células, tecidos, camadas, órgãos e lâminas)',
    material: 'nas lâminas ao microscópio',
    sectionExample: '"Tecido epitelial", "Tecido conjuntivo", "Sistema digestório"',
    itemExample: '"Célula caliciforme"',
    references: 'Junqueira & Carneiro, Ross',
    questionExamples: '"Qual estrutura/célula está indicada?", "Qual órgão/tecido é esta lâmina?"',
    hintTypesExample: 'Aspecto na lâmina, Localização no tecido, Função, Coloração, Célula/tecido, Diferencial, Correlação clínica',
  },
};
