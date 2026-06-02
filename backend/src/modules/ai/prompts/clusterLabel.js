import { z } from "zod";

export const clusterLabelOutputSchema = z.object({
  clusters: z.array(
    z.object({
      clusterId: z.number(),
      label: z.string().min(1).max(30),
    })
  ),
});

/**
 * Build prompt for AI to label clusters of semantically similar subtask titles.
 * @param {Array<{ id: number, titles: string[] }>} clusters
 * @returns {string}
 */
export function buildClusterLabelPrompt(clusters) {
  const parts = clusters
    .map(
      (c) =>
        `Cluster ${c.id} titles:\n${c.titles.map((t) => `  - "${t}"`).join("\n")}`
    )
    .join("\n\n");

  return `Label each cluster of subtask task titles with a concise 1-2 word English category.
Choose labels that capture the ACTION or DOMAIN described by the titles.
Use consistent, unique labels across clusters. Do NOT repeat the same label.

${parts}

Return ONLY valid JSON. No markdown, no explanation.
Format:
{
  "clusters": [
    { "clusterId": <number>, "label": "<1-2 word category>" }
  ]
}`;
}
