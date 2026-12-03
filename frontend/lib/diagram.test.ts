import { describe, it, expect } from 'vitest';
import { exampleDiagram } from '@/test/diagramFixture';
import { groupAt, kindOf, neighbourhood, overviewBounds, toFlow, type ComponentNode } from './diagram';

const byId = <T extends { id: string }>(items: T[], id: string) => items.find((item) => item.id === id)!;

describe('toFlow', () => {
  it('shows groups and overview edges at the overview level', () => {
    const { nodes, edges } = toFlow(exampleDiagram, { level: 'overview', focus: null, selected: null });

    expect(byId(nodes, 'left').hidden).toBeFalsy();
    expect(byId(nodes, 'a').hidden).toBe(true);
    expect(byId(edges, 'left->right').hidden).toBe(false);
    expect(byId(edges, 'a->b').hidden).toBe(true);
  });

  it('shows components and detail edges at the detail level', () => {
    const { nodes, edges } = toFlow(exampleDiagram, { level: 'detail', focus: null, selected: null });

    expect(byId(nodes, 'a').hidden).toBe(false);
    expect(byId(edges, 'left->right').hidden).toBe(true);
    expect(byId(edges, 'a->b').hidden).toBe(false);
  });

  it('lists every group before any component', () => {
    // React Flow needs a parent node before its children.
    const { nodes } = toFlow(exampleDiagram, { level: 'detail', focus: null, selected: null });
    const firstComponent = nodes.findIndex((node) => node.type === 'diagramComponent');
    const lastGroup = nodes.findLastIndex((node) => node.type === 'diagramGroup');
    expect(lastGroup).toBeLessThan(firstComponent);
    expect(byId(nodes, 'a').parentId).toBe('left');
  });

  it('leaves and enters side-by-side boxes on their facing sides', () => {
    const { edges } = toFlow(exampleDiagram, { level: 'overview', focus: null, selected: null });
    const edge = byId(edges, 'left->right');
    expect(edge.sourceHandle).toBe('source-right');
    expect(edge.targetHandle).toBe('target-left');
  });

  it('lights the focused item and its neighbours and dims the rest', () => {
    const diagram = {
      ...exampleDiagram,
      components: [
        ...exampleDiagram.components,
        { id: 'c', group: 'right', label: 'Gamma', caption: 'Third', detail: 'Gamma detail.', x: 20, y: 120 },
      ],
    };
    const { nodes, edges } = toFlow(diagram, { level: 'detail', focus: 'a', selected: null });

    expect(byId(nodes, 'a').data.dimmed).toBe(false);
    expect(byId(nodes, 'b').data.dimmed).toBe(false);
    expect(byId(nodes, 'c').data.dimmed).toBe(true);
    expect(byId(edges, 'a->b').className).toContain('is-active');
  });

  it('marks the selected component', () => {
    const { nodes } = toFlow(exampleDiagram, { level: 'detail', focus: null, selected: 'b' });
    const component = (id: string) => byId(nodes, id) as ComponentNode;
    expect(component('b').data.selected).toBe(true);
    expect(component('a').data.selected).toBe(false);
  });

  it('throws on an edge to an id that does not exist', () => {
    const broken = { ...exampleDiagram, edges: [{ from: 'a', to: 'missing' }] };
    expect(() => toFlow(broken, { level: 'detail', focus: null, selected: null })).toThrow('"missing"');
  });
});

describe('diagram helpers', () => {
  it('bounds every group', () => {
    expect(overviewBounds(exampleDiagram)).toEqual({ x: 0, y: 0, width: 500, height: 130 });
  });

  it('tells groups from components', () => {
    expect(kindOf(exampleDiagram, 'left')).toBe('group');
    expect(kindOf(exampleDiagram, 'a')).toBe('component');
    expect(kindOf(exampleDiagram, 'nope')).toBeNull();
  });

  it('finds the group under a point, or the nearest one', () => {
    expect(groupAt(exampleDiagram, 50, 50).id).toBe('left');
    expect(groupAt(exampleDiagram, 400, 50).id).toBe('right');
    // In the gap between them, but closer to the right group.
    expect(groupAt(exampleDiagram, 280, 50).id).toBe('right');
  });

  it('finds the neighbours of an id', () => {
    expect(neighbourhood(exampleDiagram, 'a')).toEqual(new Set(['a', 'b']));
  });
});
