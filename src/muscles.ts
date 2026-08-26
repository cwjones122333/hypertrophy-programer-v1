import type { MuscleGroup } from "./db";

export type MuscleSize = "large" | "small";

export interface MuscleDefinition {
  id: MuscleGroup;
  name: string;
  size: MuscleSize;
  defaultBaseSets: number;
  maxAdditionalSets: number;
}

export const MUSCLES: MuscleDefinition[] = [
  {
    id: "pecs",
    name: "Pecs",
    size: "large",
    defaultBaseSets: 7,
    maxAdditionalSets: 15,
  },
  {
    id: "lats",
    name: "Lats",
    size: "large",
    defaultBaseSets: 8,
    maxAdditionalSets: 15,
  },
  {
    id: "upperBack",
    name: "Upper Back",
    size: "large",
    defaultBaseSets: 8,
    maxAdditionalSets: 15,
  },
  {
    id: "glutes",
    name: "Glutes",
    size: "large",
    defaultBaseSets: 6,
    maxAdditionalSets: 15,
  },
  {
    id: "quads",
    name: "Quads",
    size: "large",
    defaultBaseSets: 6,
    maxAdditionalSets: 15,
  },
  {
    id: "hamstrings",
    name: "Hamstrings",
    size: "large",
    defaultBaseSets: 5,
    maxAdditionalSets: 15,
  },
  {
    id: "sideDelts",
    name: "Side Delts",
    size: "small",
    defaultBaseSets: 6,
    maxAdditionalSets: 25,
  },
  {
    id: "abs",
    name: "Abs",
    size: "small",
    defaultBaseSets: 4,
    maxAdditionalSets: 25,
  },
  {
    id: "calves",
    name: "Calves",
    size: "small",
    defaultBaseSets: 4,
    maxAdditionalSets: 25,
  },
  {
    id: "biceps",
    name: "Biceps",
    size: "small",
    defaultBaseSets: 6,
    maxAdditionalSets: 25,
  },
  {
    id: "triceps",
    name: "Triceps",
    size: "small",
    defaultBaseSets: 6,
    maxAdditionalSets: 25,
  },
  {
    id: "forearms",
    name: "Forearms",
    size: "small",
    defaultBaseSets: 4,
    maxAdditionalSets: 25,
  },
];