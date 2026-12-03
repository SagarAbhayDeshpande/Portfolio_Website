import { describe, it, expect } from 'vitest';
import { siteContent } from './site';
import { workflowContent } from './workflow';
import { COMPONENT_HEIGHT, COMPONENT_WIDTH, GROUP_HEADER, kindOf } from '@/lib/diagram';

describe('workflowContent', () => {
  it('has at least one project', () => {
    expect(workflowContent.projects.length).toBeGreaterThan(0);
  });

  it('gives every project a unique, URL-safe slug', () => {
    const slugs = workflowContent.projects.map((project) => project.slug);

    for (const slug of slugs) {
      expect(slug, `"${slug}" must be lowercase letters, digits, and hyphens only`).toMatch(
        /^[a-z0-9-]+$/,
      );
    }

    expect(new Set(slugs).size, 'two projects share a slug, so one anchor is unreachable').toBe(
      slugs.length,
    );

    for (const slug of slugs) {
      expect(
        slug,
        `project slug "${slug}" collides with the id of the page's own <Section id="workflow"> ` +
          `in app/workflow/page.tsx — /workflow/#workflow would resolve to the section, not the panel`,
      ).not.toBe('workflow');
    }
  });

  it('gives every project a name and at least one block', () => {
    for (const project of workflowContent.projects) {
      expect(project.name.trim(), `project "${project.slug}" has no name`).not.toBe('');
      expect(project.body.length, `project "${project.slug}" has an empty body`).toBeGreaterThan(0);
    }
  });

  it('gives every steps block at least one non-blank item', () => {
    for (const project of workflowContent.projects) {
      for (const block of project.body) {
        if (block.kind !== 'steps') continue;
        expect(block.items.length, `a steps block in "${project.slug}" is empty`).toBeGreaterThan(0);
        for (const item of block.items) {
          expect(item.trim(), `a step in "${project.slug}" is blank`).not.toBe('');
        }
      }
    }
  });

  it('gives every para and note block non-blank text', () => {
    for (const project of workflowContent.projects) {
      for (const block of project.body) {
        if (block.kind === 'steps') continue;
        expect(block.text.trim(), `a ${block.kind} block in "${project.slug}" is blank`).not.toBe('');
      }
    }
  });

  it('keeps the workflow page metadata distinct and non-empty', () => {
    // Two pages shipping an identical <title> is an SEO own-goal.
    expect(workflowContent.meta.title).not.toBe(siteContent.meta.title);
    expect(workflowContent.meta.title.trim()).not.toBe('');
    expect(workflowContent.meta.description.trim()).not.toBe('');
    expect(workflowContent.heading.trim()).not.toBe('');
  });
});

describe.each(workflowContent.projects.map((project) => [project.slug, project.diagram] as const))(
  'the %s diagram',
  (slug, diagram) => {
    it('has a caption and at least one group', () => {
      expect(diagram.caption.trim(), `${slug}: the diagram caption is blank`).not.toBe('');
      expect(diagram.groups.length, `${slug}: the diagram has no groups`).toBeGreaterThan(0);
    });

    it('gives every group and component a unique id', () => {
      const ids = [...diagram.groups, ...diagram.components].map((item) => item.id);
      const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
      expect(repeated, `${slug}: these ids are used twice`).toEqual([]);
    });

    it('fills in every label, summary, caption and detail', () => {
      for (const group of diagram.groups) {
        expect(group.label.trim(), `${slug}: group "${group.id}" has no label`).not.toBe('');
        expect(group.summary.trim(), `${slug}: group "${group.id}" has no summary`).not.toBe('');
      }
      for (const component of diagram.components) {
        for (const field of ['label', 'caption', 'detail'] as const) {
          expect(component[field].trim(), `${slug}: component "${component.id}" has no ${field}`).not.toBe('');
        }
      }
    });

    it('places every component inside its group, below the header', () => {
      for (const component of diagram.components) {
        const group = diagram.groups.find((g) => g.id === component.group);
        expect(group, `${slug}: component "${component.id}" names group "${component.group}", which does not exist`).toBeDefined();

        const where = `${slug}: component "${component.id}" at (${component.x}, ${component.y})`;
        expect(component.x, `${where} starts left of its group`).toBeGreaterThanOrEqual(0);
        expect(component.y, `${where} overlaps the ${GROUP_HEADER}-unit group header`).toBeGreaterThanOrEqual(GROUP_HEADER);
        expect(component.x + COMPONENT_WIDTH, `${where} runs past the right edge of "${group!.id}" (width ${group!.width})`).toBeLessThanOrEqual(group!.width);
        expect(component.y + COMPONENT_HEIGHT, `${where} runs past the bottom of "${group!.id}" (height ${group!.height})`).toBeLessThanOrEqual(group!.height);
      }
    });

    it('keeps components in the same group from overlapping', () => {
      for (const a of diagram.components) {
        for (const b of diagram.components) {
          if (a.id >= b.id || a.group !== b.group) continue;
          const apart =
            a.x + COMPONENT_WIDTH <= b.x || b.x + COMPONENT_WIDTH <= a.x ||
            a.y + COMPONENT_HEIGHT <= b.y || b.y + COMPONENT_HEIGHT <= a.y;
          expect(apart, `${slug}: components "${a.id}" and "${b.id}" overlap`).toBe(true);
        }
      }
    });

    it('keeps groups from overlapping', () => {
      for (const a of diagram.groups) {
        for (const b of diagram.groups) {
          if (a.id >= b.id) continue;
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x ||
            a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `${slug}: groups "${a.id}" and "${b.id}" overlap`).toBe(true);
        }
      }
    });

    it('joins edges to things that exist, at one level, once each', () => {
      const seen = new Set<string>();
      for (const edge of diagram.edges) {
        const name = `${slug}: edge ${edge.from} -> ${edge.to}`;
        const from = kindOf(diagram, edge.from);
        const to = kindOf(diagram, edge.to);
        expect(from, `${name}: "${edge.from}" does not exist`).not.toBeNull();
        expect(to, `${name}: "${edge.to}" does not exist`).not.toBeNull();
        expect(
          from,
          `${name} joins a group to a component. Edges join two groups (overview) or two components (detail).`,
        ).toBe(to);
        expect(edge.from, `${name} points at itself`).not.toBe(edge.to);
        expect(seen.has(`${edge.from}->${edge.to}`), `${name} is listed twice`).toBe(false);
        seen.add(`${edge.from}->${edge.to}`);
      }
    });
  },
);

