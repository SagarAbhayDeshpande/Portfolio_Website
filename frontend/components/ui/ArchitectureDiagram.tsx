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
import type { ArchitectureDiagram as Diagram, WorkflowBlock } from '@/content/types';
import {
  DETAIL_RATIO,
  groupAt,
  kindOf,
  neighbourhood,
  overviewBounds,
  toFlow,
  type DiagramNode,
  type Level,
} from '@/lib/diagram';
import { DiagramComponentNode, DiagramGroupNode } from './DiagramNodes';
import { WorkflowBody } from './WorkflowBody';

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
  /** The written workflow: the side panel's text at the overview. */
  body: WorkflowBlock[];
};

/** A view-only architecture diagram with semantic zoom: groups at the
 *  overview, the components inside them once zoomed in. A side panel follows
 *  the zoom: the project's overview, then the group in view, then the
 *  selected component.
 *
 *  It mounts its canvas only once its <details> panel is open. A canvas laid
 *  out inside a closed panel has no size, so its first fit would be wrong. The
 *  side panel renders regardless, so the overview text is in the static HTML. */
export function ArchitectureDiagram({ diagram, title, body }: ArchitectureDiagramProps) {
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

  return (
    <ReactFlowProvider>
      {/* grid-cols-1 keeps the canvas track from growing to its content on
          mobile, where the guide stacks under the canvas. */}
      <figure
        ref={hostRef}
        className="m-0 grid grid-cols-1 overflow-hidden rounded-sm border border-line bg-ink/80 md:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="relative h-[22rem] md:h-[36rem]">
          {shown && (
            <Canvas
              diagram={diagram}
              title={title}
              captionId={captionId}
              selected={selected}
              onSelect={setSelected}
            />
          )}
        </div>
        <Guide
          diagram={diagram}
          body={body}
          captionId={captionId}
          selected={selected}
          onSelect={setSelected}
        />
      </figure>
    </ReactFlowProvider>
  );
}

/** Where the viewer is: the overview fit, the level it implies, and once
 *  zoomed in, the group nearest the middle of the canvas. */
function useDiagramView(diagram: Diagram) {
  const { fitView, setViewport } = useReactFlow();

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
  const detailZoom = overview ? overview.zoom * DETAIL_RATIO : Infinity;
  const level: Level = useViewportStore((state) =>
    state.transform[2] >= detailZoom ? 'detail' : 'overview',
  );
  // A string selector: this re-renders only when the group in view changes,
  // not on every frame of a pan.
  const groupInView = useViewportStore((state) => {
    const [x, y, zoom] = state.transform;
    if (zoom < detailZoom) return null;
    return groupAt(diagram, (state.width / 2 - x) / zoom, (state.height / 2 - y) / zoom).id;
  });

  return {
    overview,
    level,
    groupInView,
    showOverview: () => {
      if (overview) void setViewport(overview, { duration: MOTION_MS });
    },
    zoomToGroup: (id: string) =>
      void fitView({ nodes: [{ id }], padding: GROUP_PADDING, duration: MOTION_MS }),
  };
}

type CanvasProps = {
  diagram: Diagram;
  title: string;
  captionId: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

function Canvas({ diagram, title, captionId, selected, onSelect }: CanvasProps) {
  const { setViewport, zoomIn, zoomOut } = useReactFlow();
  const { overview, level, showOverview, zoomToGroup } = useDiagramView(diagram);
  const [hovered, setHovered] = useState<string | null>(null);
  const finePointer = useFinePointer();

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

  // Back at the overview, no component is on screen to stay selected.
  useEffect(() => {
    if (level === 'overview') onSelect(null);
  }, [level, onSelect]);

  function activate(id: string) {
    if (kindOf(diagram, id) === 'group') zoomToGroup(id);
    else onSelect(id === selected ? null : id);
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

type GuideProps = {
  diagram: Diagram;
  body: WorkflowBlock[];
  captionId: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/** The side panel. Its text follows the zoom: the project overview, the
 *  group in view once zoomed in, or the selected component. */
function Guide({ diagram, body, captionId, selected, onSelect }: GuideProps) {
  const { level, groupInView, showOverview, zoomToGroup } = useDiagramView(diagram);
  const scrollRef = useRef<HTMLElement>(null);

  const component =
    level === 'detail' ? diagram.components.find((c) => c.id === selected) : undefined;
  const group = diagram.groups.find((g) => g.id === (component?.group ?? groupInView));
  const view = component?.id ?? group?.id ?? 'overview';

  // Picking a component in another group brings that group into view.
  function pick(id: string) {
    const target = diagram.components.find((c) => c.id === id);
    if (target && target.group !== groupInView) zoomToGroup(target.group);
    onSelect(id);
  }

  // Each view starts at its top.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [view]);

  const caption = (
    <p id={captionId} className={component || group ? 'sr-only' : 'leading-relaxed text-text/90'}>
      {diagram.caption}
    </p>
  );

  let content: ReactNode;
  if (component && group) {
    const linked = [...neighbourhood(diagram, component.id)]
      .filter((id) => id !== component.id)
      .map((id) => diagram.components.find((c) => c.id === id))
      .filter((c) => c !== undefined);

    content = (
      <>
        <BackButton onClick={() => onSelect(null)}>{group.label}</BackButton>
        <h3 className="mt-3 font-display text-xl font-semibold">{component.label}</h3>
        <p className="text-xs text-muted">{component.caption}</p>
        <p className="mt-3 leading-relaxed">{component.detail}</p>
        {linked.length > 0 && (
          <JumpList label="Connected to">
            {linked.map((c) => (
              <JumpButton key={c.id} onClick={() => pick(c.id)}>
                {c.label}
              </JumpButton>
            ))}
          </JumpList>
        )}
      </>
    );
  } else if (group) {
    content = (
      <>
        <BackButton onClick={showOverview}>Overview</BackButton>
        <div className="mt-3 flex items-center gap-2">
          <h3 className="font-display text-xl font-semibold">{group.label}</h3>
          {group.planned && (
            <span className="rounded-full border border-dashed border-muted px-2 text-[11px] text-muted">
              Planned
            </span>
          )}
        </div>
        <p className="mt-3 leading-relaxed">{group.detail}</p>
      </>
    );
  } else {
    content = (
      <>
        <p className="text-xs uppercase tracking-wider text-muted">Overview</p>
        <div className="mt-3 space-y-4">
          {caption}
          <WorkflowBody blocks={body} />
        </div>
      </>
    );
  }

  return (
    <aside
      ref={scrollRef}
      aria-label="Diagram guide"
      className="max-h-[24rem] overflow-y-auto border-t border-line bg-surface/80 p-5 text-sm md:h-[36rem] md:max-h-none md:border-t-0 md:border-l"
    >
      <p aria-live="polite" className="sr-only">
        {component ? `Showing ${component.label}` : group ? `Showing ${group.label}` : 'Showing the overview'}
      </p>
      {component || group ? caption : null}
      {content}
    </aside>
  );
}

function BackButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-xs uppercase tracking-wider text-muted transition-colors hover:text-text"
    >
      ← {children}
    </button>
  );
}

function JumpList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">{children}</ul>
    </div>
  );
}

function JumpButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="rounded-full border border-line px-3 py-1 text-xs text-muted transition-colors hover:border-muted hover:text-text"
      >
        {children}
      </button>
    </li>
  );
}

function hint(level: Level, finePointer: boolean) {
  if (level === 'detail') return finePointer ? 'Click a component for details · Esc for the overview' : 'Tap a component for details';
  return finePointer ? 'Click a group to zoom in · Ctrl/⌘ + scroll to zoom · drag to pan' : 'Tap a group to zoom in';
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
