import type { LandingRequest } from "@/types";

/**
 * Builds the prompt that will be sent to Claude Code.
 * The prompt targets the template/landing directory that Claude Code
 * will read and rewrite based on the user's request.
 */
export function buildPrompt(req: LandingRequest): string {
  return `
You are a senior front-end developer. Your task is to create a high-quality landing page by modifying the files in the current directory.

## Project context
- Project name: ${req.projectName}
- Description: ${req.description}
- Target audience: ${req.targetAudience}
- Objective: ${req.objective}
- Main CTA: ${req.cta}

## Instructions

1. Read the existing files in this directory to understand the current template structure.
2. Rewrite \`index.html\` to create a complete, production-quality landing page that matches the project context above.
3. Rewrite \`styles.css\` with clean, modern CSS that makes the page look professional.
4. The HTML must be semantic, accessible, and mobile-responsive.
5. Include the following sections (adapt content to the project context):
   - Hero section with a strong headline and sub-headline
   - Benefits/features section (3–5 items)
   - Social proof / testimonials section (2–3 items)
   - Call-to-action section with the CTA: "${req.cta}"
   - Footer with basic info
6. Do NOT use any external CSS frameworks or JavaScript libraries — pure HTML and CSS only.
7. Use a modern, clean color palette suited to the business described.
8. After making all changes, output a brief summary of what was created.

Begin by reading the existing files, then make your changes.
`.trim();
}
