"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ExternalLink,
  Flame,
  Link2,
  Loader2,
  MessageCircle,
  Pin,
  PinOff,
  Send,
  Trash2,
} from "lucide-react";
import type { CircleCommentView, CirclePostView } from "../../lib/circle-feed";
import { brandInputClass } from "../brand/primitives";

const CATEGORIES = [
  { value: "", label: "All" },
  { value: "announcement", label: "Announcements" },
  { value: "win", label: "Wins" },
  { value: "question", label: "Questions" },
  { value: "opportunity", label: "Opportunities" },
  { value: "accountability", label: "Accountability" },
];

const COMPOSE_CATEGORIES = [
  { value: "win", label: "Win", hint: "Share something that went well" },
  { value: "question", label: "Question", hint: "Ask the room for help" },
  { value: "opportunity", label: "Opportunity", hint: "A role, gig or collaboration" },
  { value: "accountability", label: "Accountability", hint: "What you'll do this week" },
];

async function api(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message ?? "Something went wrong. Try again.");
  return result.data;
}

function timeAgo(value: string | Date | null) {
  if (!value) return "";
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

function Avatar({ name, imageUrl }: { name: string; imageUrl: string }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gold/15 font-display text-sm text-gold ring-1 ring-gold/25">
      {imageUrl ? <img src={imageUrl} alt="" className="size-full object-cover" /> : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export default function CircleFeed({
  initialPosts,
  initialNextBefore,
  canAnnounce,
  viewerName,
}: {
  initialPosts: CirclePostView[];
  initialNextBefore: string | null;
  canAnnounce: boolean;
  viewerName: string;
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [nextBefore, setNextBefore] = useState(initialNextBefore);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load(category: string, before: string | null) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (before) params.set("before", before);
      const data = await api(`/api/circle/posts?${params}`, "GET");
      setPosts((current) => (before ? [...current, ...data.posts] : data.posts));
      setNextBefore(data.nextBefore);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't load posts.");
    } finally {
      setLoading(false);
    }
  }

  const update = (id: string, patch: Partial<CirclePostView>) =>
    setPosts((current) => current.map((post) => (post.id === id ? { ...post, ...patch } : post)));

  return (
    <div className="space-y-6">
      <Composer
        canAnnounce={canAnnounce}
        viewerName={viewerName}
        onPosted={(post) => {
          if (filter && filter !== post.category) return;
          // New posts go straight after any pinned posts.
          setPosts((current) => {
            const pinnedCount = post.pinned ? 0 : current.filter((item) => item.pinned).length;
            return [...current.slice(0, pinnedCount), post, ...current.slice(pinnedCount)];
          });
        }}
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter posts">
        {CATEGORIES.map((category) => (
          <button
            key={category.value}
            type="button"
            role="tab"
            aria-selected={filter === category.value}
            onClick={() => {
              setFilter(category.value);
              load(category.value, null);
            }}
            className={`rounded-full px-4 py-2 text-sm ring-1 transition ${
              filter === category.value ? "bg-gold text-on-gold ring-gold" : "text-ash ring-white/10 hover:text-bone hover:ring-white/25"
            }`}
          >
            {category.label}
          </button>
        ))}
      </div>

      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}

      {posts.length ? (
        <ul className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onChange={(patch) => update(post.id, patch)}
              onRemove={() => setPosts((current) => current.filter((item) => item.id !== post.id))}
            />
          ))}
        </ul>
      ) : loading ? null : (
        <div className="rounded-[1.75rem] border border-dashed border-white/15 p-10 text-center">
          <p className="font-display text-xl text-bone">Be the first to post.</p>
          <p className="mt-2 text-ash">Share a win, ask a question, or tell the room what you&apos;re working on.</p>
        </div>
      )}

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-ash">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </p>
      ) : nextBefore ? (
        <button
          type="button"
          onClick={() => load(filter, nextBefore)}
          className="mx-auto block rounded-full px-5 py-2.5 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60"
        >
          Load older posts
        </button>
      ) : null}
    </div>
  );
}

function Composer({
  canAnnounce,
  viewerName,
  onPosted,
}: {
  canAnnounce: boolean;
  viewerName: string;
  onPosted: (post: CirclePostView) => void;
}) {
  const options = canAnnounce
    ? [{ value: "announcement", label: "Announcement", hint: "Pinned to the top for everyone" }, ...COMPOSE_CATEGORIES]
    : COMPOSE_CATEGORIES;
  const [category, setCategory] = useState(options[0].value);
  const [body, setBody] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hint = options.find((option) => option.value === category)?.hint ?? "";

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api("/api/circle/posts", "POST", { category, body, linkUrl, pinned: category === "announcement" });
      onPosted(data.post);
      setBody("");
      setLinkUrl("");
      setShowLink(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't post.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[1.75rem] bg-ink-900 p-5 ring-1 ring-white/10 sm:p-6">
      <div className="flex gap-4">
        <Avatar name={viewerName} imageUrl="" />
        <div className="min-w-0 flex-1 space-y-4">
          <label className="sr-only" htmlFor="circle-post">Write a post</label>
          <textarea
            id="circle-post"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={4000}
            placeholder={`${hint}…`}
            className={brandInputClass}
          />
          {showLink ? (
            <input
              type="url"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="https://"
              aria-label="Link"
              className={brandInputClass}
            />
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setCategory(option.value)}
                aria-pressed={category === option.value}
                className={`rounded-full px-3 py-1.5 text-xs ring-1 transition ${
                  category === option.value ? "bg-gold/15 text-gold ring-gold/50" : "text-ash ring-white/10 hover:text-bone"
                }`}
              >
                {option.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowLink((value) => !value)}
              aria-label="Add a link"
              className="grid size-8 place-items-center rounded-full text-ash ring-1 ring-white/10 hover:text-bone"
            >
              <Link2 className="size-4" />
            </button>
            <button
              type="submit"
              disabled={busy || !body.trim()}
              className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Post
            </button>
          </div>
          {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
        </div>
      </div>
    </form>
  );
}

function PostCard({
  post,
  onChange,
  onRemove,
}: {
  post: CirclePostView;
  onChange: (patch: Partial<CirclePostView>) => void;
  onRemove: () => void;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [error, setError] = useState("");
  const announcement = post.category === "announcement";

  async function toggleLike() {
    const liked = !post.likedByMe;
    onChange({ likedByMe: liked, likeCount: post.likeCount + (liked ? 1 : -1) });
    try {
      const data = await api(`/api/circle/posts/${post.id}/like`, "POST", { liked });
      onChange({ likedByMe: liked, likeCount: data.likeCount });
    } catch (caught) {
      onChange({ likedByMe: post.likedByMe, likeCount: post.likeCount });
      setError(caught instanceof Error ? caught.message : "Couldn't save that.");
    }
  }

  async function togglePin() {
    try {
      const data = await api(`/api/circle/posts/${post.id}`, "PATCH", { pinned: !post.pinned });
      onChange({ pinned: data.pinned });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't pin that.");
    }
  }

  async function remove() {
    if (!window.confirm("Remove this post?")) return;
    try {
      await api(`/api/circle/posts/${post.id}`, "DELETE");
      onRemove();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't remove that.");
    }
  }

  return (
    <li
      className={`rounded-[1.75rem] p-5 ring-1 sm:p-6 ${
        announcement ? "bg-gradient-to-b from-gold/[0.12] to-ink-900 ring-gold/40" : "bg-ink-900 ring-white/10"
      }`}
    >
      <div className="flex items-start gap-4">
        <Avatar name={post.author.name} imageUrl={post.author.imageUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-bone">{post.author.name}</span>
            {post.author.badge ? (
              <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[11px] text-gold ring-1 ring-gold/30">{post.author.badge}</span>
            ) : null}
            <span className="text-xs text-smoke" suppressHydrationWarning>
              · {timeAgo(post.createdAt)}
            </span>
            <span className="text-xs text-smoke">· {post.categoryLabel}</span>
            {post.pinned ? (
              <span className="inline-flex items-center gap-1 text-xs text-gold">
                <Pin className="size-3" /> Pinned
              </span>
            ) : null}
          </div>
          <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-bone/90">{post.body}</p>
          {post.linkUrl ? (
            <a
              href={post.linkUrl}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="mt-3 inline-flex max-w-full items-center gap-2 truncate rounded-full px-3 py-1.5 text-sm text-gold ring-1 ring-gold/30 hover:bg-gold/10"
            >
              <ExternalLink className="size-3.5 shrink-0" />
              <span className="truncate">{post.linkUrl.replace(/^https?:\/\//, "")}</span>
            </a>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleLike}
              aria-pressed={post.likedByMe}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 transition ${
                post.likedByMe ? "bg-gold/15 text-gold ring-gold/40" : "text-ash ring-white/10 hover:text-bone"
              }`}
            >
              <Flame className="size-4" /> {post.likeCount ? post.likeCount : ""} {post.likedByMe ? "Cheered" : "Cheer"}
            </button>
            <button
              type="button"
              onClick={() => setCommentsOpen((value) => !value)}
              aria-expanded={commentsOpen}
              className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-ash ring-1 ring-white/10 hover:text-bone"
            >
              <MessageCircle className="size-4" /> {post.commentCount ? post.commentCount : ""} Comment
              {post.commentCount === 1 ? "" : "s"}
            </button>
            <span className="ml-auto flex gap-1">
              {post.canPin ? (
                <button
                  type="button"
                  onClick={togglePin}
                  aria-label={post.pinned ? "Unpin post" : "Pin post"}
                  className="grid size-8 place-items-center rounded-full text-ash hover:bg-white/5 hover:text-bone"
                >
                  {post.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
                </button>
              ) : null}
              {post.canDelete ? (
                <button
                  type="button"
                  onClick={remove}
                  aria-label="Remove post"
                  className="grid size-8 place-items-center rounded-full text-ash hover:bg-white/5 hover:text-red-300"
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </span>
          </div>
          {error ? <p role="alert" className="mt-2 text-sm text-red-400">{error}</p> : null}
          {commentsOpen ? (
            <Comments postId={post.id} onCountChange={(delta) => onChange({ commentCount: post.commentCount + delta })} />
          ) : null}
        </div>
      </div>
    </li>
  );
}

function Comments({ postId, onCountChange }: { postId: string; onCountChange: (delta: number) => void }) {
  const [comments, setComments] = useState<CircleCommentView[] | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api(`/api/circle/posts/${postId}/comments`, "GET")
      .then((data) => active && setComments(data.comments))
      .catch((caught) => active && setError(caught instanceof Error ? caught.message : "Couldn't load comments."));
    return () => {
      active = false;
    };
  }, [postId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api(`/api/circle/posts/${postId}/comments`, "POST", { body });
      setComments((current) => [...(current ?? []), data.comment]);
      onCountChange(1);
      setBody("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't comment.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await api(`/api/circle/comments/${id}`, "DELETE");
      setComments((current) => (current ?? []).filter((comment) => comment.id !== id));
      onCountChange(-1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't remove that.");
    }
  }

  return (
    <div className="mt-5 space-y-4 border-t border-white/10 pt-5">
      {comments === null && !error ? (
        <p className="flex items-center gap-2 text-sm text-ash">
          <Loader2 className="size-4 animate-spin" /> Loading comments…
        </p>
      ) : null}
      {(comments ?? []).map((comment) => (
        <div key={comment.id} className="flex gap-3">
          <Avatar name={comment.author.name} imageUrl={comment.author.imageUrl} />
          <div className="min-w-0 flex-1 rounded-2xl bg-ink-950 px-4 py-3 ring-1 ring-white/5">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-bone">{comment.author.name}</span>
              {comment.author.badge ? <span className="text-[11px] text-gold">{comment.author.badge}</span> : null}
              <span className="text-xs text-smoke" suppressHydrationWarning>
                {timeAgo(comment.createdAt)}
              </span>
              {comment.canDelete ? (
                <button
                  type="button"
                  onClick={() => remove(comment.id)}
                  aria-label="Remove comment"
                  className="ml-auto text-smoke hover:text-red-300"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
            <p className="mt-1 whitespace-pre-line break-words text-sm text-bone/85">{comment.body}</p>
          </div>
        </div>
      ))}
      <form onSubmit={submit} className="flex gap-2">
        <label className="sr-only" htmlFor={`comment-${postId}`}>Write a comment</label>
        <input
          id={`comment-${postId}`}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={2000}
          placeholder="Add a comment"
          className={brandInputClass}
        />
        <button
          type="submit"
          disabled={busy || !body.trim()}
          aria-label="Send comment"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-gold text-on-gold hover:bg-gold-bright disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </button>
      </form>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}
