import type { MuscleGroup } from "./db";
import { MUSCLES } from "./muscles";

export function getMuscleDefinition(muscle: MuscleGroup) {
  return MUSCLES.find((m) => m.id === muscle);
}

export function getDefaultBaseVolume(
  muscle: MuscleGroup,
): number {
  const definition = getMuscleDefinition(muscle);

  if (!definition) {
    throw new Error(`Unknown muscle: ${muscle}`);
  }

  return definition.defaultBaseSets;
}

export function getMaximumSpecializationVolume(
  muscle: MuscleGroup,
  baseSets: number,
): number {
  const definition = getMuscleDefinition(muscle);

  if (!definition) {
    throw new Error(`Unknown muscle: ${muscle}`);
  }

  return baseSets + definition.maxAdditionalSets;
}

export function getSpecializationAddition(
  muscle: MuscleGroup,
  baseSets: number,
  plannedSets: number,
): number {
  const definition = getMuscleDefinition(muscle);

  if (!definition) {
    throw new Error(`Unknown muscle: ${muscle}`);
  }

  const maximum =
    baseSets + definition.maxAdditionalSets;

  return Math.max(
    0,
    Math.min(plannedSets, maximum) - baseSets,
  );
}