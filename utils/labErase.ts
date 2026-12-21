import type { AnatomyModelAsset, LabSimulation } from '../types';

// Todo arquivo do acervo antigo do Laboratório Virtual: imagens das questões e peças 3D (as que
// estão nas questões e as que só existem no banco de peças), sem repetir.
export const collectLabFileUrls = (
  simulations: readonly Pick<LabSimulation, 'questions'>[],
  models: readonly Pick<AnatomyModelAsset, 'url'>[],
): string[] => {
  const urls = new Set<string>();
  for (const sim of simulations) {
    for (const question of sim.questions ?? []) {
      if (question.imageUrl) urls.add(question.imageUrl);
      if (question.model3d?.modelUrl) urls.add(question.model3d.modelUrl);
    }
  }
  models.forEach((model) => { if (model.url) urls.add(model.url); });
  return [...urls];
};

export const chunk = <T>(items: readonly T[], size: number): T[][] => {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
};
