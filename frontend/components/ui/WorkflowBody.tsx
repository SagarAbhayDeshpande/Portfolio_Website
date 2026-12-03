import type { WorkflowBlock } from '@/content/types';

type WorkflowBodyProps = {
  blocks: WorkflowBlock[];
  className?: string;
};

/** Renders a project's body blocks, sized for the diagram's side panel.
 *
 *  Blocks are keyed by index: their order is their identity, the list is static
 *  at build time, and keying on text would collide the moment two paragraphs
 *  matched.
 *
 *  The default branch assigns to `never`, so adding a kind to WorkflowBlock
 *  without writing its renderer fails `tsc` rather than rendering nothing. */
export function WorkflowBody({ blocks, className = '' }: WorkflowBodyProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      {blocks.map((block, index) => {
        const key = `${block.kind}-${index}`;

        switch (block.kind) {
          case 'para':
            return (
              <p key={key} className="leading-relaxed">
                {block.text}
              </p>
            );

          case 'steps':
            return (
              <ol
                key={key}
                className="ml-4 list-decimal space-y-1.5 leading-relaxed marker:text-muted"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>{item}</li>
                ))}
              </ol>
            );

          case 'note':
            return (
              <aside
                key={key}
                className="border-l-2 border-accent bg-ink/60 py-2 pl-3 text-xs leading-relaxed text-muted"
              >
                {block.text}
              </aside>
            );

          default: {
            const exhaustive: never = block;
            return exhaustive;
          }
        }
      })}
    </div>
  );
}
