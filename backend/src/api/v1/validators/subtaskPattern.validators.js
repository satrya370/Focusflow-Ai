import { z } from "zod";

// All endpoints in this router use query parameters only — no body validation needed
export const getPatternsSummarySchema = z.object({});

export const getAvoidancePatternsSchema = z.object({});

export const getEnergyPatternsSchema = z.object({});

export const getWorstGroupsSchema = z.object({});

export const getBestGroupsSchema = z.object({});