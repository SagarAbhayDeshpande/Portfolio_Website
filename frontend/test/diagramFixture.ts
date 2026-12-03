import type { ArchitectureDiagram } from '@/content/types';

/** Two groups side by side, one component each, one edge at each level. */
export const exampleDiagram: ArchitectureDiagram = {
  caption: 'Example architecture.',
  groups: [
    { id: 'left', label: 'Left group', summary: 'Left summary', detail: 'Left detail.', x: 0, y: 0, width: 200, height: 130 },
    { id: 'right', label: 'Right group', summary: 'Right summary', detail: 'Right detail.', x: 300, y: 0, width: 200, height: 130 },
  ],
  components: [
    { id: 'a', group: 'left', label: 'Alpha', caption: 'First', detail: 'Alpha detail.', x: 20, y: 50 },
    { id: 'b', group: 'right', label: 'Beta', caption: 'Second', detail: 'Beta detail.', x: 20, y: 50 },
  ],
  edges: [
    { from: 'left', to: 'right', label: 'Overview edge', flow: true },
    { from: 'a', to: 'b', label: 'Detail edge' },
  ],
};
