import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { WorkflowProject } from '@/content/types';
import { exampleDiagram } from '@/test/diagramFixture';
import { ProjectPanel } from './ProjectPanel';

const project: WorkflowProject = {
  slug: 'example-project',
  name: 'Example Project',
  diagram: exampleDiagram,
  body: [{ kind: 'steps', items: ['First step', 'Second step'] }],
};

describe('ProjectPanel', () => {
  it('renders a details element whose id is the project slug', () => {
    // The id is what makes /workflow/#example-project resolve.
    const { container } = render(<ProjectPanel project={project} />);

    const details = container.querySelector('details');
    expect(details).not.toBeNull();
    expect(details).toHaveAttribute('id', 'example-project');
  });

  it('puts the project name in a level-2 heading inside the summary', () => {
    const { container } = render(<ProjectPanel project={project} />);

    const heading = screen.getByRole('heading', { level: 2, name: 'Example Project' });
    expect(heading).toBeInTheDocument();

    const summary = container.querySelector('summary');
    expect(summary).not.toBeNull();
    expect(summary!.contains(heading)).toBe(true);
  });

  it('renders open when it is the first panel', () => {
    const { container } = render(<ProjectPanel project={project} isFirst />);
    expect(container.querySelector('details')).toHaveAttribute('open');
  });

  it('renders closed when it is not the first panel', () => {
    const { container } = render(<ProjectPanel project={project} />);
    expect(container.querySelector('details')).not.toHaveAttribute('open');
  });

  it('opens the diagram guide on the overview', () => {
    // The guide is in the static HTML, before the canvas ever mounts.
    render(<ProjectPanel project={project} />);

    const guide = screen.getByRole('complementary', { name: 'Diagram guide' });
    expect(guide).toHaveTextContent('Overview');
    expect(guide).toHaveTextContent('Example architecture.');
  });

  it('renders the diagram as a figure described by its caption', () => {
    render(<ProjectPanel project={project} />);

    const figure = screen.getByRole('figure');
    expect(figure).toHaveTextContent('Example architecture.');
  });

  it('mounts the diagram canvas only once its panel opens', () => {
    // A canvas laid out inside a closed <details> has no size to fit to.
    const { container } = render(<ProjectPanel project={project} />);
    expect(container.querySelector('.react-flow')).toBeNull();

    const details = container.querySelector('details')!;
    act(() => {
      details.open = true;
      fireEvent(details, new Event('toggle'));
    });
    expect(container.querySelector('.react-flow')).not.toBeNull();
  });

  it('renders the body in the guide, keeping list semantics', () => {
    const { container } = render(<ProjectPanel project={project} />);

    const list = container.querySelector('ol');
    expect(list).not.toBeNull();
    expect(list!.querySelectorAll('li')).toHaveLength(2);
  });
});
