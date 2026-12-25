"use client";

import type { ComponentType } from "react";

import type { SparkLearningSession, SparkSessionTurn, SparkTopic } from "@/modules/spark/types";

import { ConnectThemesExperience } from "./experiences/ConnectThemesExperience";
import { DefendPostureExperience } from "./experiences/DefendPostureExperience";
import { FeynmanExperience } from "./experiences/FeynmanExperience";
import { GuidedQuestionsExperience } from "./experiences/GuidedQuestionsExperience";
import { HuntErrorsExperience } from "./experiences/HuntErrorsExperience";
import { RealCaseExperience } from "./experiences/RealCaseExperience";

interface ExperienceProps {
  session: SparkLearningSession;
  topics: SparkTopic[];
  initialTurns: SparkSessionTurn[];
}

const EXPERIENCES: Partial<Record<SparkLearningSession["engine"], ComponentType<ExperienceProps>>> = {
  socratic: GuidedQuestionsExperience,
  debugger: HuntErrorsExperience,
  devils_advocate: DefendPostureExperience,
  bridge_builder: ConnectThemesExperience,
  roleplay: RealCaseExperience,
  feynman: FeynmanExperience,
};

/** Cada método con Nova tiene su propia pantalla. Las pruebas viven en /tests. */
export function MethodRenderer(props: ExperienceProps) {
  const Experience = EXPERIENCES[props.session.engine];
  return Experience ? <Experience {...props} /> : null;
}
