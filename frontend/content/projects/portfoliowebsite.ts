import type { WorkflowProject } from '../types';

// ---------------------------------------------------------------------------
// TODO: The image dimensions are set to the exact values. Update so they are generic.
// (Might need to remake those images from drawio to fit the desired dimentions 1920x1080)
// The work looks text heavy. Research with UI/UX perspective to come up with a better way of displaying the workflow.  
// ---------------------------------------------------------------------------
export const portfoliowebsite: WorkflowProject = {
  slug: 'portfoliowebsite',
  name: 'Portfolio Website',
  diagram: {
    caption:
      'Architecture of this site: a static export served from S3 through CloudFront, a chat backend on Bedrock, CI on GitHub Actions, and CloudFormation stacks with cost alerts.',
    // Components are 160 x 60 (lib/diagram.ts) and start below the group's
    // 44-unit header. Columns sit at x 20 / 200 (wide groups) or 30 (narrow).
    groups: [
      {
        id: 'visitor',
        label: 'Visitor',
        summary: 'A browser anywhere',
        detail:
          'Visitors only ever download static files, plus one API call when they use the chat. No server renders a page per request.',
        x: 0,
        y: 80,
        width: 200,
        height: 130,
      },
      {
        id: 'hosting',
        label: 'Static hosting',
        summary: 'Route 53, CloudFront and a private S3 bucket',
        detail:
          'Phase 1. The Next.js static export sits in a private S3 bucket and reaches visitors through CloudFront over HTTPS, with Route 53 for DNS. Storage costs are negligible and CloudFront stays inside the free tier.',
        x: 300,
        y: 0,
        width: 380,
        height: 290,
      },
      {
        id: 'chat',
        label: 'Chat backend',
        summary: 'Lambda answering from my notes with Bedrock',
        detail:
          'The "Interview me" chat. A Lambda pulls the most relevant passages from my notes through a Bedrock Knowledge Base on S3 Vectors, then has the model answer from them. The site is not connected to it yet.',
        x: 300,
        y: 380,
        width: 380,
        height: 290,
        planned: true,
      },
      {
        id: 'cicd',
        label: 'CI/CD',
        summary: 'GitHub Actions verifies every build',
        detail:
          'Every run checks the whole site: typecheck, lint, unit tests, the static build, and Playwright end-to-end tests. The verified out/ folder is kept as an artifact and copied to S3 by hand for now.',
        x: 780,
        y: 0,
        width: 220,
        height: 290,
      },
      {
        id: 'ops',
        label: 'Provisioning & cost',
        summary: 'CloudFormation stacks and spend alerts',
        detail:
          'Infrastructure as code: one CloudFormation stack per service, linked through .env values rather than cross-stack outputs. AWS Budgets and Cost Anomaly Detection watch the bill.',
        x: 780,
        y: 380,
        width: 220,
        height: 290,
      },
    ],
    components: [
      {
        id: 'browser',
        group: 'visitor',
        label: 'Browser',
        caption: 'Static pages + chat',
        detail:
          'Loads the exported pages from CloudFront and sends chat questions straight to the chat API. No server renders anything per request.',
        x: 20,
        y: 50,
      },

      {
        id: 'route53',
        group: 'hosting',
        label: 'Route 53',
        caption: 'DNS',
        detail:
          "Hosts the domain's DNS. A and AAAA alias records point the domain at the CloudFront distribution.",
        x: 20,
        y: 50,
      },
      {
        id: 'acm',
        group: 'hosting',
        label: 'ACM certificate',
        caption: 'TLS · us-east-1',
        detail:
          'A free public certificate for HTTPS. CloudFront only accepts certificates issued in us-east-1, so it lives there.',
        x: 200,
        y: 50,
      },
      {
        id: 'cloudfront',
        group: 'hosting',
        label: 'CloudFront',
        caption: 'CDN · HTTPS',
        detail:
          'Serves the site from edge locations over TLS 1.2+. index.html is the default root object, and 403/404 responses map to the exported 404 page.',
        x: 20,
        y: 130,
      },
      {
        id: 'rewrite',
        group: 'hosting',
        label: 'URL rewrite',
        caption: 'CloudFront Function',
        detail:
          "Runs on every viewer request and turns /workflow/ into /workflow/index.html, because the S3 REST origin doesn't resolve directory indexes.",
        x: 200,
        y: 130,
      },
      {
        id: 's3',
        group: 'hosting',
        label: 'S3 bucket',
        caption: 'Private origin',
        detail:
          'Holds the exported site. The bucket is private: only CloudFront can read it, through Origin Access Control.',
        x: 200,
        y: 210,
      },

      {
        id: 'api',
        group: 'chat',
        label: 'Chat API',
        caption: 'HTTPS endpoint',
        detail: 'The public endpoint the chat posts to. It takes one question of up to 500 characters.',
        x: 20,
        y: 50,
      },
      {
        id: 'lambda',
        group: 'chat',
        label: 'Chat Lambda',
        caption: 'Python',
        detail:
          'Validates the question, retrieves the most relevant notes, and asks the model for an answer. Throttling and errors come back as plain messages.',
        x: 200,
        y: 50,
      },
      {
        id: 'model',
        group: 'chat',
        label: 'Nova 2 Lite',
        caption: 'Bedrock Converse',
        detail:
          'Writes the answer from the retrieved notes. The Converse API keeps the code model-agnostic, so the model is easy to swap.',
        x: 20,
        y: 130,
      },
      {
        id: 'kb',
        group: 'chat',
        label: 'Knowledge Base',
        caption: 'Bedrock · retrieval',
        detail: 'A Bedrock Knowledge Base over my own notes. It returns the passages closest to the question.',
        x: 200,
        y: 130,
      },
      {
        id: 'vectors',
        group: 'chat',
        label: 'S3 Vectors',
        caption: 'Vector store',
        detail:
          'The vector store behind the Knowledge Base. Chosen over OpenSearch Serverless, which costs hundreds of dollars a month even when idle.',
        x: 200,
        y: 210,
      },

      {
        id: 'repo',
        group: 'cicd',
        label: 'GitHub repo',
        caption: 'Site, infra, backend',
        detail: 'One repository for the frontend, the CloudFormation templates, and the chat backend.',
        x: 30,
        y: 50,
      },
      {
        id: 'actions',
        group: 'cicd',
        label: 'GitHub Actions',
        caption: 'Verify every build',
        detail:
          'Runs typecheck, lint, unit tests, the static build, and Playwright end-to-end tests against the exported files.',
        x: 30,
        y: 130,
      },
      {
        id: 'artifact',
        group: 'cicd',
        label: 'Build artifact',
        caption: 'out/ · kept 7 days',
        detail: 'The verified static export. For now it is copied to the S3 bucket by hand.',
        x: 30,
        y: 210,
      },

      {
        id: 'cloudformation',
        group: 'ops',
        label: 'CloudFormation',
        caption: 'One stack per service',
        detail:
          'Separate stacks for the S3 bucket and the CloudFront distribution. Values pass between them through .env, never through cross-stack outputs.',
        x: 30,
        y: 50,
      },
      {
        id: 'budgets',
        group: 'ops',
        label: 'AWS Budgets',
        caption: 'Spend alerts',
        detail:
          'Alerts when spending passes the budget. The domain is about $16 a year; S3 and CloudFront sit inside the free tier.',
        x: 30,
        y: 130,
      },
      {
        id: 'anomaly',
        group: 'ops',
        label: 'Cost Anomaly',
        caption: 'Detection',
        detail:
          'Flags unusual spending, once it has enough history to know what normal looks like.',
        x: 30,
        y: 210,
      },
    ],
    edges: [
      { from: 'visitor', to: 'hosting', label: 'HTTPS', flow: true },
      { from: 'visitor', to: 'chat', label: 'Questions', flow: true },
      { from: 'cicd', to: 'hosting', label: 'Deploy out/' },
      { from: 'ops', to: 'hosting', label: 'Provisions' },

      { from: 'browser', to: 'route53', label: 'DNS' },
      { from: 'browser', to: 'cloudfront', label: 'GET', flow: true },
      { from: 'route53', to: 'cloudfront' },
      { from: 'acm', to: 'cloudfront', label: 'TLS' },
      { from: 'cloudfront', to: 'rewrite' },
      { from: 'cloudfront', to: 's3', label: 'OAC', flow: true },
      { from: 'browser', to: 'api', label: 'POST', flow: true },
      { from: 'api', to: 'lambda', flow: true },
      { from: 'lambda', to: 'kb', label: 'Retrieve', flow: true },
      { from: 'kb', to: 'vectors' },
      { from: 'lambda', to: 'model', label: 'Converse', flow: true },
      { from: 'repo', to: 'actions', label: 'Push' },
      { from: 'actions', to: 'artifact', label: 'Build' },
      { from: 'artifact', to: 's3', label: 's3 sync' },
      { from: 'cloudformation', to: 's3' },
      { from: 'cloudformation', to: 'cloudfront' },
    ],
  },
  body: [
    {
      kind: 'para',
      text: 'Personal Website Project',
    },
    {
      kind: 'steps',
      items: [
        'Research a range of portfolio websites.',
        'Identify common patterns: portfolios typically include a home page with a personal photo and short introduction, a projects page, and social links.',
        'Research technologies suitable for building a basic website.',
        'Compare technologies on ease of use, build cost, performance optimization, and ability to scale to zero, factoring in my familiarity with each.',
        'Host the site on AWS, given my existing expertise with the platform.',
        'Budget: $16 USD per year for the domain. S3 storage costs are negligible, and CloudFront usage falls within the free tier (1M requests, 100 GB data transfer, 5 GB S3 storage).',
        'Set up AWS Budgets to monitor costs.',
        'Phase 1: Static hosting with Route 53, S3, and CloudFront. Phase 2: Add a database and backend layer.',
        'Have Claude generate an initial build. The design is unsatisfactory, provide additional context. A wireframe of the desired layout.',
        'Add relevant frontend design skills to Claude. The design can be refined later; the priority is to get a working version live first.',
        'Secure the domain using Route 53.',
        'Use CloudFormation to provision the S3 and CloudFront resources.',
        'Set up a GitHub Actions workflow for CI/CD.',
      ],
    },
    {
      kind: 'note',
      text: 'AWS Cost Anomaly Detection does not trigger alerts until it has enough historical data to establish a baseline of normal spending. AWS has recently introduced hard spending caps for budgets.',
    },
  ],
};
