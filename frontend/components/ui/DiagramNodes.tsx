'use client';

import { Handle, Position, useViewportStore, type NodeProps } from '@xyflow/react';
import type { ComponentNode, GroupNode } from '@/lib/diagram';

const SIDES = [
  ['top', Position.Top],
  ['right', Position.Right],
  ['bottom', Position.Bottom],
  ['left', Position.Left],
] as const;

/** An anchor on every side, both ways. lib/diagram.ts picks which one each
 *  edge uses. Invisible: nothing here is connectable. */
function Anchors() {
  return SIDES.flatMap(([side, position]) => [
    <Handle
      key={`source-${side}`}
      id={`source-${side}`}
      type="source"
      position={position}
      isConnectable={false}
      className="pointer-events-none! opacity-0!"
    />,
    <Handle
      key={`target-${side}`}
      id={`target-${side}`}
      type="target"
      position={position}
      isConnectable={false}
      className="pointer-events-none! opacity-0!"
    />,
  ]);
}

export function DiagramGroupNode({ data, width = 0, height = 0 }: NodeProps<GroupNode>) {
  const zoom = useViewportStore((state) => state.transform[2]);
  const border = data.planned ? 'border-dashed' : '';

  if (data.level === 'overview') {
    // Overview text is sized in screen pixels, then divided by the zoom, so a
    // label reads the same on a phone as on a wide monitor. A box too small
    // on screen for its summary shows the label alone.
    const screenWidth = width * zoom;
    const labelPx = Math.min(18, Math.max(11, screenWidth / 8));
    const roomy = screenWidth >= 120 && height * zoom >= 80;

    return (
      <div
        className={`flex h-full w-full cursor-zoom-in flex-col items-center justify-center gap-2 rounded-lg border-2 border-line bg-surface text-center transition-opacity duration-200 hover:border-muted ${border} ${data.dimmed ? 'opacity-40' : ''}`}
        style={{ padding: 12 / zoom }}
      >
        <Anchors />
        <p className="font-display font-semibold leading-tight" style={{ fontSize: labelPx / zoom }}>
          {data.label}
        </p>
        {roomy && (
          <p className="leading-snug text-muted" style={{ fontSize: 13 / zoom }}>
            {data.summary}
          </p>
        )}
        {roomy && data.planned && <PlannedBadge size={11 / zoom} />}
      </div>
    );
  }

  return (
    <div className={`h-full w-full rounded-lg border border-line bg-surface/50 ${border}`}>
      <Anchors />
      <div className="flex items-center gap-2 px-4 pt-3">
        <p className="font-display text-[15px] font-semibold">{data.label}</p>
        {data.planned && <PlannedBadge size={11} />}
      </div>
    </div>
  );
}

function PlannedBadge({ size }: { size: number }) {
  return (
    <span
      className="rounded-full border border-dashed border-muted px-2 leading-relaxed text-muted"
      style={{ fontSize: size }}
    >
      Planned
    </span>
  );
}

export function DiagramComponentNode({ data }: NodeProps<ComponentNode>) {
  return (
    <div
      className={`diagram-fade-in flex h-full w-full cursor-pointer flex-col justify-center rounded-md border bg-ink px-3 transition-[opacity,border-color] duration-200 ${
        data.selected ? 'border-accent' : 'border-line hover:border-muted'
      } ${data.dimmed ? 'opacity-35' : ''}`}
    >
      <Anchors />
      <p className="truncate text-[14px] font-semibold leading-tight">{data.label}</p>
      <p className="mt-1 truncate text-[11px] leading-tight text-muted">{data.caption}</p>
    </div>
  );
}
