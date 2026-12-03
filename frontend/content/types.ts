/** A referenced image. width/height are required: they reserve layout space
 *  and prevent shift while the image loads. Both site photos are portrait. */
export type ImageRef = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

/** `href` must be a root-relative path with a trailing slash, matching
 *  next.config.ts's `trailingSlash: true`, and must resolve to a page that
 *  exists. content/site.test.ts enforces both. */
export type MenuItem = {
  href: string;
  label: string;
};

export type SocialLink = {
  platform: string;
  /** Accessible name for the link, e.g. "GitHub profile". */
  label: string;
  href: string;
};

export type SiteContent = {
  identity: {
    name: string;
    tagline: string;
    logo: ImageRef;
  };
  meta: {
    title: string;
    description: string;
    /** Absolute origin, used for metadataBase, OG urls, and the sitemap. */
    siteUrl: string;
  };
  menu: MenuItem[];
  socials: SocialLink[];
  /** The hero has no heading of its own — its heading is the page <h1>,
   *  composed from identity.name and identity.tagline. */
  hero: {
    photo: ImageRef;
    body: string[];
  };
  chat: {
    heading: string;
    intro: string;
    /** Shown beside the conversation. Phase 2 replaces it with the
     *  talking-head avatar, so it keeps the portrait frame. */
    avatar: ImageRef;
    /** The assistant's opening line, shown before anyone types. */
    greeting: string;
    /** One-tap starter questions, shown until the first message is sent. */
    suggestions: string[];
    /** Shown under the input: answers are generated, so say so. */
    disclaimer: string;
    /** Shown instead of a working input when no API URL was set at build. */
    offline: string;
  };
};

/** A unit of a project's explanation. `steps` is a real ordered sequence:
 *  a workflow's numbering is meaning, not decoration. */
export type WorkflowBlock =
  | { kind: 'para'; text: string }
  | { kind: 'steps'; items: string[] }
  | { kind: 'note'; text: string };

/** A box at the overview zoom level. Its components appear inside it once the
 *  viewer zooms in. Coordinates are canvas units, not pixels. */
export type DiagramGroup = {
  id: string;
  label: string;
  /** One short line under the label at overview zoom. */
  summary: string;
  /** Shown in the diagram's side panel while this group is zoomed into. */
  detail: string;
  /** Top-left corner and size. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Not built yet: drawn dashed and badged "Planned". */
  planned?: boolean;
};

/** A box inside a group, shown once zoomed in. Every component is the same
 *  size: COMPONENT_WIDTH x COMPONENT_HEIGHT in lib/diagram.ts. */
export type DiagramComponent = {
  id: string;
  /** The id of the group it sits inside. */
  group: string;
  label: string;
  /** A few words under the label, e.g. "CDN". */
  caption: string;
  /** Shown in the diagram's side panel when the component is selected. */
  detail: string;
  /** Top-left corner, relative to its group's top-left. */
  x: number;
  y: number;
};

/** An arrow. Between two groups it shows at overview zoom; between two
 *  components it shows once zoomed in. It never joins a group to a component. */
export type DiagramEdge = {
  from: string;
  to: string;
  label?: string;
  /** Moving dashes: marks the path a request takes. */
  flow?: boolean;
};

export type ArchitectureDiagram = {
  /** One sentence on the whole architecture: the side panel's lead at the
   *  overview, and the canvas's accessible description. */
  caption: string;
  groups: DiagramGroup[];
  components: DiagramComponent[];
  edges: DiagramEdge[];
};

export type WorkflowProject = {
  /** Anchor id and React key — /workflow/#slug. Lowercase, digits, hyphens. */
  slug: string;
  /** The panel's title: the project name. */
  name: string;
  /** The interactive architecture diagram. */
  diagram: ArchitectureDiagram;
  /** The written workflow, shown in the diagram's side panel at the
   *  overview zoom level. */
  body: WorkflowBlock[];
};

export type WorkflowContent = {
  meta: { title: string; description: string };
  /** The page <h1>. */
  heading: string;
  projects: WorkflowProject[];
};
