import type { WorkflowProject } from '@/content/types';
import { ArchitectureDiagram } from '@/components/ui/ArchitectureDiagram';
import { WorkflowBody } from '@/components/ui/WorkflowBody';

type ProjectPanelProps = {
  project: WorkflowProject;
  /** The first panel renders open, so the page never loads looking empty. */
  isFirst?: boolean;
};

/** One project, as one native disclosure.
 *
 *  <details> is deliberate: the browser owns the open state, so the panel
 *  needs no JavaScript of its own, and gets keyboard operation, disclosure
 *  semantics, and find-in-page expansion for free. Only the diagram inside is
 *  a client component. The <h2> sits inside <summary> so the heading outline survives while
 *  the summary stays the control. */
export function ProjectPanel({ project, isFirst = false }: ProjectPanelProps) {
  return (
    <details
      id={project.slug}
      open={isFirst}
      className="group scroll-mt-24 border-b border-line py-8"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-6 [&::-webkit-details-marker]:hidden">
        <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{project.name}</h2>

        {/* Decorative: the summary already announces its own state. */}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
          className="h-5 w-5 shrink-0 stroke-current text-muted transition-transform group-open:rotate-180"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>

      {/* The diagram needs the full width to be legible; the written
          workflow follows it and doubles as its text alternative. */}
      <div className="mt-8">
        <ArchitectureDiagram diagram={project.diagram} title={project.name} />
      </div>
      <div className="mt-10 max-w-prose">
        <WorkflowBody blocks={project.body} />
      </div>
    </details>
  );
}
