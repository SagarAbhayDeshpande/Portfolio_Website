'use client';

import '@xyflow/react/dist/base.css';
import {
  Background,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  getViewportForBounds,
  useReactFlow,
  useViewportStore,
  type NodeMouseHandler,
} from '@xyflow/react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { ArchitectureDiagram as Diagram } from '@/content/types';
import {
  DETAIL_RATIO,
  kindOf,
  overviewBounds,
  toFlow,
  type DiagramNode,
  type Level,
} from '@/lib/diagram';
import { DiagramComponentNode, DiagramGroupNode } from './DiagramNodes';

const NODE_TYPES = { diagramGroup: DiagramGroupNode, diagramComponent: DiagramComponentNode };

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 3;
// v13 reads a bare number as pixels; a percentage scales with the canvas.
const OVERVIEW_PADDING = '6%';
const GROUP_PADDING = '10%';
const MOTION_MS = 500;

type ArchitectureDiagramProps = {
  diagram: Diagram;
  /** The project name, for the canvas's accessible name. */
  title: string;
};

/** A view-only architecture diagram with semantic zoom: groups at the
 *  overview, the components inside them once zoomed in.
 *
 *  It mounts its canvas only once its <details> panel is open. A canvas laid
 *  out inside a closed panel has no size, so its first fit would be wrong. */
export function ArchitectureDiagram({ diagram, title }: ArchitectureDiagramProps) {
  const hostRef = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const captionId = useId();

  useEffect(() => {
    const details = hostRef.current?.closest('details');
    if (!details) {
      setShown(true);
      return;
    }
    const sync = () => {
      if (details.open) setShown(true);
    };
    sync();
    details.addEventListener('toggle', sync);
    return () => details.removeEventListener('toggle', sync);
  }, []);

  const component = diagram.components.find((c) => c.id === selected);

  return (
    <figure ref={hostRef} className="m-0">
      <div className="relative h-[22rem] overflow-hidden rounded-sm border border-line bg-ink/80 md:h-[34rem]">
        {shown && (
          <ReactFlowProvider>
            <Canvas
              diagram={diagram}
              title={title}
              captionId={captionId}
              selected={selected}
              onSelect={setSelected}
            />
          </ReactFlowProvider>
        )}
      </div>

      <div
        aria-live="polite"
        className="mt-3 min-h-[5.5rem] rounded-sm border border-line bg-surface/80 px-4 py-3 backdrop-blur"
      >
        {component ? (
          <>
            <p className="font-semibold">{component.label}</p>
            <p className="mt-1 text-sm leading-relaxed text-text/80">{component.detail}</p>
          </>
        ) : (
          <p className="text-sm text-muted">
            Zoom into a group, then select a component to read what it does.
          </p>
        )}
      </div>

      <figcaption id={captionId} className="mt-2 text-xs text-muted">
        {diagram.caption}
      </figcaption>
    </figure>
  );
}

type CanvasProps = {
  diagram: Diagram;
  title: string;
  captionId: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

function Canvas({ diagram, title, captionId, selected, onSelect }: CanvasProps) {
  const { fitView, setViewport, zoomIn, zoomOut } = useReactFlow();
  const [hovered, setHovered] = useState<string | null>(null);
  const finePointer = useFinePointer();

  // The overview is the fit of every group. Zoomed DETAIL_RATIO past it, the
  // components appear: the threshold follows the canvas size, so a phone and
  // a monitor cross it at the same point relative to their own overview.
  const width = useViewportStore((state) => state.width);
  const height = useViewportStore((state) => state.height);
  const bounds = useMemo(() => overviewBounds(diagram), [diagram]);
  const overview = useMemo(
    () =>
      width && height
        ? getViewportForBounds(bounds, width, height, MIN_ZOOM, MAX_ZOOM, OVERVIEW_PADDING)
        : null,
    [bounds, width, height],
  );
  const level: Level = useViewportStore((state) =>
    overview && state.transform[2] >= overview.zoom * DETAIL_RATIO ? 'detail' : 'overview',
  );

  // A hovered id only counts at the level that shows it.
  const hoverFocus =
    hovered && (kindOf(diagram, hovered) === 'group') === (level === 'overview') ? hovered : null;
  const focus = hoverFocus ?? (level === 'detail' ? selected : null);

  const { nodes, edges } = useMemo(
    () => toFlow(diagram, { level, focus, selected }),
    [diagram, level, focus, selected],
  );

  // Fit the overview once, as soon as the canvas has a size.
  const fitted = useRef(false);
  useEffect(() => {
    if (!overview || fitted.current) return;
    fitted.current = true;
    void setViewport(overview);
  }, [overview, setViewport]);

  function showOverview() {
    if (overview) void setViewport(overview, { duration: MOTION_MS });
  }

  function activate(id: string) {
    if (kindOf(diagram, id) === 'group') {
      void fitView({ nodes: [{ id }], padding: GROUP_PADDING, duration: MOTION_MS });
    } else {
      onSelect(id === selected ? null : id);
    }
  }

  const onNodeClick: NodeMouseHandler<DiagramNode> = (_, node) => activate(node.id);

  // Nodes take focus; Enter or Space on one acts like a click.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      onSelect(null);
      showOverview();
      return;
    }
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const id = (event.target as HTMLElement).closest<HTMLElement>('.react-flow__node')?.dataset.id;
    if (!id) return;
    event.preventDefault();
    activate(id);
  }

  return (
    <ReactFlow<DiagramNode>
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      aria-label={`${title} architecture diagram`}
      aria-describedby={captionId}
      onNodeClick={onNodeClick}
      onNodeMouseEnter={(_, node) => setHovered(node.id)}
      onNodeMouseLeave={() => setHovered(null)}
      onPaneClick={() => onSelect(null)}
      onKeyDown={onKeyDown}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      // View only.
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      edgesFocusable={false}
      // The page keeps the scroll wheel. Zoom is Ctrl/⌘ + wheel, a trackpad
      // pinch, the buttons, or a click on a group.
      zoomOnScroll={false}
      panOnScroll={false}
      preventScrolling={false}
      zoomOnDoubleClick={false}
      // A finger drag scrolls the page; only a mouse drags the canvas.
      panOnDrag={finePointer}
      zoomOnPinch={finePointer}
      className={finePointer ? 'diagram' : 'diagram is-touch'}
    >
      <Background gap={24} size={1} color="var(--color-line)" />

      <Panel position="top-left" className="m-3!">
        <LevelBadge level={level} onOverview={showOverview} />
      </Panel>

      <Panel position="top-right" className="m-3! flex gap-1">
        <ControlButton label="Zoom in" onClick={() => void zoomIn({ duration: 200 })}>
          <path d="M12 5v14M5 12h14" />
        </ControlButton>
        <ControlButton label="Zoom out" onClick={() => void zoomOut({ duration: 200 })}>
          <path d="M5 12h14" />
        </ControlButton>
        <ControlButton label="Show the whole diagram" onClick={showOverview}>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </ControlButton>
      </Panel>

      <Panel position="bottom-left" className="m-3! rounded-sm bg-ink/80 px-2 py-1 text-xs text-muted">
        {hint(level, finePointer)}
      </Panel>
    </ReactFlow>
  );
}

function hint(level: Level, finePointer: boolean) {
  if (level === 'detail') return finePointer ? 'Click a component for details · Esc for the overview' : 'Tap a component for details';
  return finePointer ? 'Click a group to zoom in · Ctrl/⌘ + scroll to zoom · drag to pan' : 'Tap a group to zoom in';
}

function LevelBadge({ level, onOverview }: { level: Level; onOverview: () => void }) {
  if (level === 'overview') {
    return (
      <span className="rounded-full border border-line bg-ink/80 px-3 py-1 text-xs text-muted">
        Overview
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onOverview}
      className="rounded-full border border-line bg-ink/80 px-3 py-1 text-xs text-text transition-colors hover:border-muted"
    >
      ← Overview
    </button>
  );
}

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-sm border border-line bg-ink/80 text-muted transition-colors hover:border-muted hover:text-text"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </button>
  );
}

/** True for a mouse or trackpad. Starts false, so touch devices never trap
 *  the page's scroll while hydrating. */
function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(pointer: fine)');
    const sync = () => setFine(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return fine;
}
