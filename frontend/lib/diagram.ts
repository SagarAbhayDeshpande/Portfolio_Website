import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { ArchitectureDiagram, DiagramComponent, DiagramGroup } from '@/content/types';

/** Every component box is this size, in canvas units. Content positions
 *  components on this assumption, and content/workflow.test.ts checks they
 *  fit inside their group. */
export const COMPONENT_WIDTH = 160;
export const COMPONENT_HEIGHT = 60;

/** Room at the top of a group for its label once zoomed in. Components must
 *  start below it. */
export const GROUP_HEADER = 44;

/** Zoomed in this far past the overview fit, the diagram shows detail. */
export const DETAIL_RATIO = 1.6;

export type Level = 'overview' | 'detail';

export type GroupData = {
  label: string;
  summary: string;
  planned: boolean;
  level: Level;
  dimmed: boolean;
};

export type ComponentData = {
  label: string;
  caption: string;
  dimmed: boolean;
  selected: boolean;
};

export type GroupNode = Node<GroupData, 'diagramGroup'>;
export type ComponentNode = Node<ComponentData, 'diagramComponent'>;
export type DiagramNode = GroupNode | ComponentNode;

type Side = 'top' | 'right' | 'bottom' | 'left';
type Rect = { x: number; y: number; width: number; height: number };

/** The box that holds every group: what the overview zoom fits. */
export function overviewBounds(diagram: ArchitectureDiagram): Rect {
  const left = Math.min(...diagram.groups.map((g) => g.x));
  const top = Math.min(...diagram.groups.map((g) => g.y));
  const right = Math.max(...diagram.groups.map((g) => g.x + g.width));
  const bottom = Math.max(...diagram.groups.map((g) => g.y + g.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Whether an id names a group (true), a component (false), or nothing. */
export function kindOf(diagram: ArchitectureDiagram, id: string): 'group' | 'component' | null {
  if (diagram.groups.some((g) => g.id === id)) return 'group';
  if (diagram.components.some((c) => c.id === id)) return 'component';
  return null;
}

function absoluteRect(diagram: ArchitectureDiagram, id: string): Rect {
  const group = diagram.groups.find((g) => g.id === id);
  if (group) return group;

  const component = diagram.components.find((c) => c.id === id);
  const parent = component && diagram.groups.find((g) => g.id === component.group);
  if (!component || !parent) throw new Error(`Diagram has no group or component "${id}".`);
  return {
    x: parent.x + component.x,
    y: parent.y + component.y,
    width: COMPONENT_WIDTH,
    height: COMPONENT_HEIGHT,
  };
}

/** Leave and enter on the facing sides: left/right when the boxes sit more
 *  side by side than stacked, top/bottom otherwise. */
function facingSides(from: Rect, to: Rect): [Side, Side] {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2);
  const dy = to.y + to.height / 2 - (from.y + from.height / 2);
  const horizontal = Math.abs(dx) / (from.width + to.width) >= Math.abs(dy) / (from.height + to.height);
  if (horizontal) return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

/** The group under a canvas point, or the nearest one to it: what the viewer
 *  is looking at once zoomed in. */
export function groupAt(diagram: ArchitectureDiagram, x: number, y: number): DiagramGroup {
  let nearest = diagram.groups[0];
  let best = Infinity;
  for (const group of diagram.groups) {
    // Distance from the point to the box; zero when inside it.
    const dx = Math.max(group.x - x, 0, x - (group.x + group.width));
    const dy = Math.max(group.y - y, 0, y - (group.y + group.height));
    const distance = Math.hypot(dx, dy);
    if (distance < best) {
      best = distance;
      nearest = group;
    }
  }
  return nearest;
}

/** Ids joined to `focus` by an edge, plus `focus` itself. */
export function neighbourhood(diagram: ArchitectureDiagram, focus: string): Set<string> {
  const ids = new Set([focus]);
  for (const edge of diagram.edges) {
    if (edge.from === focus) ids.add(edge.to);
    if (edge.to === focus) ids.add(edge.from);
  }
  return ids;
}

type FlowOptions = {
  level: Level;
  /** Hovered or selected id: it and its neighbours stay lit, the rest dim. */
  focus: string | null;
  selected: string | null;
};

/** Content to React Flow. Pure, so the level and highlight rules are unit
 *  tested without a canvas. */
export function toFlow(
  diagram: ArchitectureDiagram,
  { level, focus, selected }: FlowOptions,
): { nodes: DiagramNode[]; edges: Edge[] } {
  const lit = focus ? neighbourhood(diagram, focus) : null;
  const dimmed = (id: string) => lit !== null && !lit.has(id);

  // Groups first: React Flow needs a parent before its children.
  const groupNodes: GroupNode[] = diagram.groups.map((group: DiagramGroup) => ({
    id: group.id,
    type: 'diagramGroup',
    position: { x: group.x, y: group.y },
    width: group.width,
    height: group.height,
    // Below the edges, so an arrow crossing a group stays visible.
    zIndex: -1,
    ariaLabel: `${group.label}: ${group.summary}`,
    data: {
      label: group.label,
      summary: group.summary,
      planned: group.planned ?? false,
      level,
      dimmed: level === 'overview' && dimmed(group.id),
    },
  }));

  const componentNodes: ComponentNode[] = diagram.components.map((component: DiagramComponent) => ({
    id: component.id,
    type: 'diagramComponent',
    parentId: component.group,
    position: { x: component.x, y: component.y },
    width: COMPONENT_WIDTH,
    height: COMPONENT_HEIGHT,
    hidden: level === 'overview',
    ariaLabel: `${component.label}: ${component.caption}`,
    data: {
      label: component.label,
      caption: component.caption,
      dimmed: dimmed(component.id),
      selected: component.id === selected,
    },
  }));

  const edges: Edge[] = diagram.edges.map((edge) => {
    const [sourceSide, targetSide] = facingSides(
      absoluteRect(diagram, edge.from),
      absoluteRect(diagram, edge.to),
    );
    const edgeLevel: Level = kindOf(diagram, edge.from) === 'group' ? 'overview' : 'detail';
    const active = focus !== null && (edge.from === focus || edge.to === focus);
    const colour = active ? 'var(--color-text)' : 'var(--color-muted)';

    return {
      id: `${edge.from}->${edge.to}`,
      source: edge.from,
      target: edge.to,
      sourceHandle: `source-${sourceSide}`,
      targetHandle: `target-${targetSide}`,
      type: 'smoothstep',
      label: edge.label,
      animated: edge.flow ?? false,
      hidden: edgeLevel !== level,
      // Above every node, so arrows into a component's group are not hidden.
      zIndex: 10,
      className: active ? 'diagram-edge is-active' : focus ? 'diagram-edge is-dimmed' : 'diagram-edge',
      markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: colour },
    };
  });

  return { nodes: [...groupNodes, ...componentNodes], edges };
}
