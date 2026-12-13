'use client';

import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { posts, type Post } from '../lib/posts';
import type { ExtendedRecordMap } from 'notion-types';

const NotionRenderer = lazy(() =>
  import('react-notion-x').then((mod) => ({ default: mod.NotionRenderer }))
);

import 'react-notion-x/src/styles.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const BLUEPRINTS_SRC = '/blog/blueprints.js';

type BlueprintsApi = { mount: (o: { clip: HTMLElement; layer: HTMLElement; scroller: HTMLElement; content: HTMLElement }) => () => void };

/** Load a script once and resolve when it has run. */
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded) resolve();
      else existing.addEventListener('load', () => resolve());
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.dataset.src = src;
    s.async = true;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

interface BlogViewProps {
  initialSlug?: string | null;
  onPostChange?: (slug: string | null) => void;
}

export default function BlogView({ initialSlug, onPostChange }: BlogViewProps) {
  const [activePost, setActivePost] = useState<Post | null>(
    initialSlug ? posts.find((p) => p.slug === initialSlug) ?? null : null
  );
  const [recordMap, setRecordMap] = useState<ExtendedRecordMap | null>(null);
  const [htmlBody, setHtmlBody] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);
  const notionRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);

  // Likes
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);

  // Comments
  const [comments, setComments] = useState<{ text: string; name: string; timestamp: string }[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentName, setCommentName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setRecordMap(null);
    setHtmlBody(null);
    if (!activePost) {
      setRecordMap(null);
      setLikes(0);
      setLiked(false);
      setComments([]);
      return;
    }
    setLoading(true);
    if (activePost.notionId) {
      fetch(`/api/notion?pageId=${activePost.notionId}`)
        .then((r) => {
          if (!r.ok) throw new Error(`Failed to load post (${r.status})`);
          return r.json() as Promise<ExtendedRecordMap>;
        })
        .then((data) => setRecordMap(data))
        .catch(() => setRecordMap(null))
        .finally(() => setLoading(false));
    } else if (activePost.bodyUrl) {
      // Posts written outside Notion ship their body as static HTML from this repo.
      fetch(activePost.bodyUrl)
        .then((r) => {
          if (!r.ok) throw new Error(`Failed to load post (${r.status})`);
          return r.text();
        })
        .then((html) => setHtmlBody(html))
        .catch(() => setHtmlBody(null))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    // Load likes
    fetch(`${API_URL}/api/blog/${activePost.slug}/likes`)
      .then((r) => r.json())
      .then((data) => setLikes(data.likes ?? 0))
      .catch(() => {});

    // Load comments
    fetch(`${API_URL}/api/blog/${activePost.slug}/comments`)
      .then((r) => r.json())
      .then((data) => setComments(Array.isArray(data) ? data : []))
      .catch(() => {});

    // Check if already liked this post
    try {
      const likedPosts = JSON.parse(localStorage.getItem('blog-likes') || '{}');
      setLiked(!!likedPosts[activePost.slug]);
    } catch {
      setLiked(false);
    }
  }, [activePost]);

  // HTML posts: syntax highlighting, copy buttons and the blueprint background.
  useEffect(() => {
    const article = articleRef.current;
    if (!htmlBody || !article || !activePost) return;
    // Highlight code, and again if React swaps the post's DOM out from under us.
    const highlight = () => {
      const hljs = (window as unknown as { hljs?: { highlightElement: (el: Element) => void } }).hljs;
      article.querySelectorAll('pre code:not(.hljs)').forEach((el) => hljs?.highlightElement(el));
    };
    const observer = new MutationObserver(() => highlight());
    loadScript('https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js')
      .then(() => {
        highlight();
        observer.observe(article, { childList: true, subtree: true });
      })
      .catch(() => {});
    const onClick = (e: MouseEvent) => {
      // Tabs in the checks panel at the end of a post.
      const tab = (e.target as HTMLElement).closest<HTMLButtonElement>('.ck-tab');
      if (tab) {
        const list = tab.closest('.ck-tabs');
        list?.querySelectorAll<HTMLButtonElement>('.ck-tab').forEach((b) => {
          const on = b === tab;
          b.setAttribute('aria-selected', String(on));
          const panel = article.querySelector<HTMLElement>(`#${b.getAttribute('aria-controls')}`);
          if (panel) panel.hidden = !on;
        });
        return;
      }
      // Links to other posts (#blog/slug) open in place.
      const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#blog/"]');
      const linked = link && posts.find((p) => link.getAttribute('href')?.endsWith(`#blog/${p.slug}`));
      if (linked) {
        e.preventDefault();
        setActivePost(linked);
        onPostChange?.(linked.slug);
        contentRef.current?.scrollTo({ top: 0 });
        return;
      }
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.copy');
      if (!btn) return;
      const code = btn.closest('.code')?.querySelector('code');
      if (!code) return;
      const done = (label: string) => {
        btn.textContent = label;
        setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
      };
      navigator.clipboard?.writeText(code.textContent || '').then(() => done('Copied'), () => done('Copy failed'));
    };
    article.addEventListener('click', onClick);
    // Minimal voiceover player (no duration shown on purpose). Delegated from the article,
    // so it keeps working if React swaps the post's DOM after hydration.
    const onListenClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const box = target.closest<HTMLElement>('.listen');
      const audio = box?.querySelector('audio');
      if (!box || !audio) return;
      if (target.closest('.listen-btn')) {
        if (audio.paused) void audio.play(); else audio.pause();
      } else if (target.closest('.listen-bar')) {
        const bar = box.querySelector<HTMLElement>('.listen-bar')!;
        const r = bar.getBoundingClientRect();
        const go = () => { audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration; };
        if (audio.duration) go(); else { audio.addEventListener('loadedmetadata', go, { once: true }); audio.load(); }
      }
    };
    // Media events don't bubble, but they do pass through ancestors in the capture phase.
    const onMedia = (e: Event) => {
      const audio = e.target as HTMLAudioElement;
      const box = audio.closest?.('.listen');
      if (!box) return;
      const btn = box.querySelector<HTMLButtonElement>('.listen-btn');
      const fill = box.querySelector<HTMLElement>('.listen-bar span');
      if (e.type === 'play' && btn) { btn.innerHTML = '&#10074;&#10074;'; btn.setAttribute('aria-label', 'Pause'); }
      if (e.type === 'pause' && btn) { btn.innerHTML = '&#9654;'; btn.setAttribute('aria-label', 'Play'); }
      if (e.type === 'timeupdate' && fill && audio.duration) fill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    };
    article.addEventListener('click', onListenClick);
    ['play', 'pause', 'timeupdate'].forEach((type) => article.addEventListener(type, onMedia, true));
    return () => {
      observer.disconnect();
      article.removeEventListener('click', onClick);
      article.removeEventListener('click', onListenClick);
      ['play', 'pause', 'timeupdate'].forEach((type) => article.removeEventListener(type, onMedia, true));
      article.querySelector('audio')?.pause();
    };
  }, [htmlBody, activePost, onPostChange]);

  // Blueprint linework behind every post, in the current theme's colors.
  useEffect(() => {
    const content = htmlBody ? articleRef.current : recordMap ? notionRef.current : null;
    const clip = clipRef.current;
    const layer = layerRef.current;
    const scroller = contentRef.current;
    if (!content || !clip || !layer || !scroller) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    loadScript(BLUEPRINTS_SRC)
      .then(() => {
        const api = (window as unknown as { vvBlueprints?: BlueprintsApi }).vvBlueprints;
        if (!cancelled && api) cleanup = api.mount({ clip, layer, scroller, content });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [htmlBody, recordMap]);

  const handleLike = async () => {
    if (!activePost) return;
    try {
      const res = await fetch(`${API_URL}/api/blog/${activePost.slug}/like`, {
        method: 'POST',
      });
      if (!res.ok) return;
      const data = await res.json();
      setLikes(data.likes ?? likes + 1);
      setLiked(true);
      const likedPosts = JSON.parse(localStorage.getItem('blog-likes') || '{}');
      likedPosts[activePost.slug] = true;
      localStorage.setItem('blog-likes', JSON.stringify(likedPosts));
    } catch {}
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/blog/${activePost.slug}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: commentText.trim(), name: commentName.trim() || 'anonymous' }),
      });
      if (!res.ok) return;
      const newComment = await res.json();
      setComments((prev) => [...prev, newComment]);
      setCommentText('');
    } catch {}
    setSubmitting(false);
  };

  const openPost = (post: Post) => {
    setActivePost(post);
    onPostChange?.(post.slug);
  };

  const closePost = () => {
    setActivePost(null);
    onPostChange?.(null);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="blog-view">
      {activePost && (htmlBody || recordMap) && (
        <div className="blog-bp-clip" ref={clipRef} aria-hidden="true">
          <div className="blog-bp-layer" ref={layerRef} />
        </div>
      )}
      <div className="blog-content" ref={contentRef}>
        {activePost && (
          <button className="blog-back" onClick={closePost}>
            &larr; back
          </button>
        )}
        {activePost ? (
          loading ? (
            <p className="blog-loading">loading...</p>
          ) : recordMap || htmlBody ? (
            <>
              {/* Like button at top of article */}
              <div className="blog-like-row">
                <button
                  className={`blog-like-btn${liked ? ' blog-like-btn--liked' : ''}`}
                  onClick={handleLike}
                  disabled={liked}
                >
                  {liked ? '\u2665' : '\u2661'} {likes}
                </button>
              </div>

              {recordMap ? (
                <div className="notion-page-wrapper" ref={notionRef}>
                  <Suspense fallback={<p className="blog-loading">loading...</p>}>
                    <NotionRenderer
                      recordMap={recordMap}
                      fullPage={false}
                      darkMode={true}
                      disableHeader={true}
                    />
                  </Suspense>
                </div>
              ) : (
                <article className="html-post" ref={articleRef}>
                  <h1 className="html-post-title">{activePost.title}</h1>
                  {activePost.subtitle && <p className="html-post-subtitle">{activePost.subtitle}</p>}
                  {activePost.illustrated && (
                    <a className="html-post-illustrated" href={activePost.illustrated}>
                      illustrated version &rarr;
                    </a>
                  )}
                  {/* Trusted HTML built from this repo's own post source. */}
                  <div dangerouslySetInnerHTML={{ __html: htmlBody ?? '' }} />
                </article>
              )}

              {/* Comments at bottom */}
              <div className="blog-engagement">
                <div className="blog-comments">
                  <h3 className="blog-comments-title">comments</h3>
                  {comments.length === 0 && (
                    <p className="blog-comments-empty">no comments yet — be the first!</p>
                  )}
                  {comments.map((c, i) => (
                    <div key={i} className="blog-comment">
                      <div className="blog-comment-header">
                        <span className="blog-comment-name">{c.name}</span>
                        <span className="blog-comment-date">{formatDate(c.timestamp)}</span>
                      </div>
                      <p className="blog-comment-text">{c.text}</p>
                    </div>
                  ))}

                  <form className="blog-comment-form" onSubmit={handleComment}>
                    <input
                      className="blog-comment-input blog-comment-name-input"
                      type="text"
                      placeholder="name (optional)"
                      value={commentName}
                      onChange={(e) => setCommentName(e.target.value)}
                      maxLength={30}
                    />
                    <textarea
                      className="blog-comment-input blog-comment-textarea"
                      placeholder="leave a comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      maxLength={500}
                      rows={3}
                    />
                    <button
                      className="blog-comment-submit"
                      type="submit"
                      disabled={submitting || !commentText.trim()}
                    >
                      {submitting ? 'posting...' : 'post'}
                    </button>
                  </form>
                </div>
              </div>
            </>
          ) : (
            <p className="blog-loading">failed to load post.</p>
          )
        ) : (
          <ul className="blog-post-list">
            {posts.filter((post) => !post.hidden).map((post) => (
              <li key={post.slug}>
                <button
                  className="blog-post-item"
                  onClick={() => openPost(post)}
                >
                  <span className="blog-post-item-title">{post.title}</span>
                  <span className="blog-post-item-date">{post.date}</span>
                  <span className="blog-post-item-desc">{post.description}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
