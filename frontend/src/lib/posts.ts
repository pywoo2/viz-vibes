export interface Post {
  /** Notion page rendered inside the blog view. */
  notionId?: string;
  /** Static HTML body (in public/) rendered inside the blog view instead of a Notion page. */
  bodyUrl?: string;
  /** Script that draws the blueprint background for an HTML post. */
  blueprints?: string;
  /** Standalone illustrated version of the post. */
  illustrated?: string;
  slug: string;
  title: string;
  date: string;
  description: string;
}

export const posts: Post[] = [
  {
    bodyUrl: '/blog/agent-voice/body.html',
    blueprints: '/blog/agent-voice/blueprints.js',
    illustrated: '/blog/agent-voice',
    slug: 'agent-voice',
    title: 'I taught an agent my writing style by counting it',
    date: '2026-12-12',
    description: 'Measuring my own writing with Python, comparing it to agents, and turning the gaps into a style policy.',
  },
  {
    notionId: '3321eff1cf488087b71aebc4fab2e3bc',
    slug: 'building-viz-vibes',
    title: 'Building Viz-Vibes',
    date: '2026-03-29',
    description: 'Personal expression in the age of AI — and how this site got built in a weekend.',
  },
  {
    notionId: '20a1eff1cf4880c8a0e5ce9a65657b82',
    slug: 'rekindling-a-love',
    title: 'Rekindling A Love',
    date: '2025-06-05',
    description: 'My relationship with running — from COVID addiction to something deeper.',
  },
];
