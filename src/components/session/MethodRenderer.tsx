"use client";

import type { ComponentType } from "react";

import type { SparkLearningSession, SparkSessionTurn, TopicInfo } from "@/modules/spark/types";

import { ConnectThemesExperience } from "./experiences/ConnectThemesExperience";
import { ContrastExperience } from "./experiences/ContrastExperience";
import { DefendPostureExperience } from "./experiences/DefendPostureExperience";
import { FeynmanExperience } from "./experiences/FeynmanExperience";
import { GuidedQuestionsExperience } from "./experiences/GuidedQuestionsExperience";
import { HuntErrorsExperience } from "./experiences/HuntErrorsExperience";
import { OralExperience } from "./experiences/OralExperience";
import { PracticeExperience } from "./experiences/PracticeExperience";
import { RealCaseExperience } from "./experiences/RealCaseExperience";

interface ExperienceProps {
  session: SparkLearningSession;
  topics: TopicInfo[];
  initialTurns: SparkSessionTurn[];
}

const EXPERIENCES: Partial<Record<SparkLearningSession["engine"], ComponentType<ExperienceProps>>> = {
  socratic: GuidedQuestionsExperience,
  feynman: FeynmanExperience,
  contrast: ContrastExperience,
  practice: PracticeExperience,
  oral: OralExperience,
  debugger: HuntErrorsExperience,

  // Ya no se ofrecen: es para terminar una sesión que quedó abierta.
  devils_advocate: DefendPostureExperience,
  bridge_builder: ConnectThemesExperience,
  roleplay: RealCaseExperience,
};

/** Cada método con Nova tiene su propia pantalla. Las pruebas viven en /tests. */
export function MethodRenderer(props: ExperienceProps) {
  const Experience = EXPERIENCES[props.session.engine];
  return Experience ? <Experience {...props} /> : null;
}
