---
name: taste
description: >-
  Applies Taste Skill design guidance when creating or revising user-facing web
  interfaces, including pages, components, dashboards, and HTML reports. Use
  for visual design and frontend implementation, not backend-only changes.
---

# Taste Skill

## When to use this skill

Use this skill when creating or modifying user-facing HTML, CSS, or JavaScript,
including landing pages, dashboards, UI components, and HTML reports. Do not
apply it to backend-only work, CLI tools, or other non-UI code.

Use these principles when shaping user-facing interface design. Start from the
product's content and purpose, establish a clear visual hierarchy, and choose a
coherent visual direction instead of defaulting to a generic template.

## Visual design

- Use a deliberate type system, consistent spacing, and a restrained palette
  with a clear accent. Honor an explicitly established brand palette.
- Prefer varied, purposeful composition over repeated layouts. Avoid three
  equal feature cards by default; consider asymmetric grids or alternating
  sections when they improve the content.
- Use real interface content and working controls. Do not fabricate product
  screenshots, dashboards, terminals, or task lists from decorative elements.
- Keep image labels and captions outside the image area. Use photography credits
  only when they are real and relevant.
- Use decorative SVG artwork only when the brief calls for it or a simple
  geometric mark is appropriate.

## Avoid generic decoration

- Do not use section-numbering eyebrows, hero version labels, decorative text
  strips, unnecessary version/build footers, or atmospheric location/time
  strips.
- Do not add scroll prompts or decorative status dots. Use a status indicator
  only when it communicates a real state.
- Avoid identical top and bottom borders on every row of long lists or tables;
  choose a layout that makes the information easier to scan.
- Avoid default AI-purple palettes and mesh gradients unless the product brand
  explicitly calls for them.
- Do not use em dashes or en dashes in user-facing copy; use a hyphen or
  restructure the sentence.

## Motion and implementation

- Do not attach `window.addEventListener("scroll", ...)` for scroll-driven UI.
  Prefer the framework's motion tools, `IntersectionObserver`, or CSS
  scroll-driven animations where suitable.
- Preserve semantic HTML, keyboard access, responsive behavior, and readable
  contrast while applying the visual direction.
- Keep interactions functional and use animation only when it supports
  hierarchy, feedback, or navigation.

For the source guidance, see [Taste Skill documentation](https://www.tasteskill.dev/docs#skills).
