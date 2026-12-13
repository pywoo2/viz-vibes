export interface Post {
  /** Notion page rendered inside the blog view. */
  notionId?: string;
  /** Static HTML body (in public/) rendered inside the blog view instead of a Notion page. */
  bodyUrl?: string;
  /** Kept out of the blog list; reachable only by link. */
  hidden?: boolean;
  /** Standalone illustrated version of the post. */
  illustrated?: string;
  /** Line under the title of an HTML post. */
  subtitle?: string;
  slug: string;
  title: string;
  date: string;
  description: string;
}

export const posts: Post[] = [
  {
    bodyUrl: '/blog/agent-voice/policy.html',
    slug: 'writing-policy',
    title: 'My writing policy',
    date: '2026-12-12',
    description: 'The full style policy an agent reads before it writes in my voice.',
    hidden: true,
  },
  {
    bodyUrl: '/blog/agent-voice/body.html',
    illustrated: '/blog/agent-voice',
    slug: 'agent-voice',
    title: "Agents Don't Have to Write AI Slop",
    date: '2026-12-12',
    description: 'How I turned my own writing into rules an agent follows, and how you can do it too.',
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
