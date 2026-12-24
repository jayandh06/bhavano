"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import { pruneHiddenAttributes, type FieldDef } from "@bhavano/types/categoryFields";
import { SELLER_NOTE_MAX_LENGTH } from "@bhavano/types/listingCopyAssist";
import { DESCRIPTION_NOTE_MIN_LENGTH } from "@bhavano/types/listingDescriptionSuggestion";
import type { DetailsIssue } from "@bhavano/types/postDetailsIssues";
import type { PostFieldEvent } from "@bhavano/types/postFieldEvents";
import {
  optionalPostQuestions,
  questionAnswerText,
  questionIssues,
  requiredPostQuestions,
  type PostQuestion,
} from "@bhavano/types/postQuestions";
import { addNoteIdea, GUIDED_SUMMARY, guidedNext, guidedStep, noteIdeas, optionalAnswerText, type GuidedProgress } from "@bhavano/types/guidedPost";
import { fieldClass, outlineButtonClass, primaryButtonClass, secondaryButtonClass } from "@/lib/formStyles";
import { scrollToTarget } from "@/lib/postDetailsFocus";
import { useMarket } from "@/lib/useMarket";
import { GuidedFields } from "./GuidedFields";
import { Icon } from "./Icon";

type Attributes = Record<string, string | string[]>;

/** Answers shown above the question on screen before they fold away. */
const RECENT_ANSWERS = 2;
/** Long enough to see the choice you tapped turn green, short enough not to wait for it. */
const AUTO_ADVANCE_MS = 220;

/**
 * The guided version of the post-ad Details step: one question at a time on the left, the ad filling in on the right (a sheet on
 * phones). docs/plans/post-ad-guided-conversation.md.
 *
 * It holds no answers. Every one goes straight into the wizard's own form state through the props, so the rules, the draft, the preview
 * and the full form all see the same ad. What it decides is only which question comes next.
 */
export function GuidedPostFlow({
  category,
  transactionType,
  subject,
  attributes,
  onAttributesChange,
  issues,
  errors,
  otherMessages,
  fieldNote,
  askSellerType,
  priceEmpty,
  answers,
  progress,
  onProgressChange,
  backToPreview,
  note,
  onNoteChange,
  descriptionIsOwn,
  onRewriteDescription,
  preparingMedia,
  blocks,
  savedLabel,
  onTouched,
  onQuestion,
  onEvent,
  onChangeSubject,
  onUseFullForm,
  onPreview,
  onSaveForPhotosLater,
  savingForPhotosLater,
}: {
  category: ListingCategory;
  transactionType: TransactionType;
  /** "Apartment, for rent". */
  subject: string;
  attributes: Attributes;
  onAttributesChange: (updater: (prev: Attributes) => Attributes) => void;
  issues: DetailsIssue[];
  /** Messages on screen, by attribute key. */
  errors: Record<string, string>;
  /** Messages on screen, by issue target. */
  otherMessages: Record<string, string>;
  fieldNote: { key: string; text: string } | null;
  askSellerType: boolean;
  priceEmpty: boolean;
  /** The wizard's own answers in a few words, by question id. */
  answers: Record<string, string>;
  progress: GuidedProgress;
  onProgressChange: (update: (prev: GuidedProgress) => GuidedProgress) => void;
  /** Came from a "change" link on Preview: finishing the question goes back there. */
  backToPreview: boolean;
  note: string;
  onNoteChange: (note: string) => void;
  descriptionIsOwn: boolean;
  onRewriteDescription: () => void;
  preparingMedia: boolean;
  blocks: {
    lastAd: ReactNode;
    price: ReactNode;
    location: ReactNode;
    photos: ReactNode;
    ownerType: ReactNode;
    title: ReactNode;
    description: ReactNode;
    aiWriter: ReactNode;
    card: ReactNode;
  };
  savedLabel: string | null;
  onTouched: (targets: string[]) => void;
  onQuestion: (id: string) => void;
  onEvent: (event: PostFieldEvent, detail: { field: string; ms?: number; left?: number }) => void;
  onChangeSubject: () => void;
  onUseFullForm: () => void;
  onPreview: () => void;
  /** Given only when photos are all that is missing: saves the ad without them. */
  onSaveForPhotosLater?: () => void;
  savingForPhotosLater: boolean;
}) {
  const market = useMarket();
  const input = { category, transactionType, attributes, marketId: market.id, askSellerType };
  const required = requiredPostQuestions(input);
  const optional = optionalPostQuestions(input);
  const isDone = (q: PostQuestion) =>
    questionIssues(q, issues).length === 0 && !(q.kind === "price" && priceEmpty && !progress.answered.includes(q.id));
  const doneCount = required.filter(isDone).length;
  const step = guidedStep({ progress, required, optional, isDone });
  const stepId = step === GUIDED_SUMMARY ? GUIDED_SUMMARY : step.id;
  const question = step === GUIDED_SUMMARY ? null : step;
  const answerOf = (q: PostQuestion) =>
    q.required ? (answers[q.id] ?? questionAnswerText(q, attributes, market.id)) : optionalAnswerText(q, attributes, market.id);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const shownAtRef = useRef(0);
  const [advanceFrom, setAdvanceFrom] = useState<string | null>(null);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [writeOwn, setWriteOwn] = useState(false);

  const pinnedId = progress.current;
  // Pin the question that was worked out, so that finishing it does not swap it for the next one mid-word.
  useEffect(() => {
    if (pinnedId !== stepId) onProgressChange((prev) => ({ ...prev, current: stepId }));
  }, [pinnedId, stepId, onProgressChange]);

  // A new question starts at its heading: in view, read out by a screen reader, and on a computer ready to type into.
  const lastShownRef = useRef<string | null>(null);
  useEffect(() => {
    shownAtRef.current = Date.now();
    onQuestion(stepId);
    const first = lastShownRef.current === null;
    const card = cardRef.current;
    if (!card || lastShownRef.current === stepId) return;
    lastShownRef.current = stepId;
    // Left where it is when all of it can be seen, so the ad beside it stays in view too.
    card.style.scrollMarginTop = "";
    const box = card.getBoundingClientRect();
    const inView = box.top >= parseFloat(getComputedStyle(card).scrollMarginTop) && box.bottom <= window.innerHeight;
    if (!first && !inView) {
      // Scrolling back up on a wide screen brings the whole site header back (HeaderCompactOnScroll), which is taller than the compact one
      // the normal margin allows for.
      const goingUp = box.top < parseFloat(getComputedStyle(card).scrollMarginTop);
      card.style.scrollMarginTop = goingUp && window.matchMedia("(min-width: 640px)").matches ? "180px" : "";
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
    const field = card.querySelector<HTMLElement>("input, select, textarea, button");
    const typeStraightAway =
      window.matchMedia("(pointer: fine)").matches &&
      ((field instanceof HTMLInputElement && ["text", "number"].includes(field.type) && !field.closest("#post-field-location")) ||
        field instanceof HTMLTextAreaElement);
    (typeStraightAway ? field : headingRef.current)?.focus({ preventScroll: true });
    // Only when the question changes: `onQuestion` is a fresh function on every render of the wizard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepId]);

  function goTo(id: string) {
    setShowAllAnswers(false);
    setSheetOpen(false);
    setAdvanceFrom(null);
    onProgressChange((prev) => ({ ...prev, current: id }));
  }

  function leave(from: PostQuestion, how: "done" | "skipped") {
    // Next on an optional question left empty is a skip, so the admin's table tells the two apart.
    const event = how === "done" && (from.required || answerOf(from) !== "") ? "question_done" : "question_skipped";
    // Photos put off stay unfinished and come back last; skipping an optional question needs nothing remembered.
    const putOff = how === "skipped" && from.required;
    const others = progress.deferred.filter((id) => id !== from.id);
    const deferred = putOff ? [...others, from.id] : others;
    const answered = !putOff && !progress.answered.includes(from.id) ? [...progress.answered, from.id] : progress.answered;
    const left = required.filter((q) => !isDone(q) && (q.id !== from.id || putOff)).length;
    onEvent(event, { field: from.id, ms: Date.now() - shownAtRef.current, left });
    setShowAllAnswers(false);
    setSheetOpen(false);
    if (backToPreview && !putOff && left === 0) {
      onProgressChange((prev) => ({ ...prev, answered, deferred, current: GUIDED_SUMMARY }));
      onPreview();
      return;
    }
    const next = guidedNext({ from, deferred, answered, required, optional, isDone });
    onProgressChange((prev) => ({ ...prev, answered, deferred, current: next }));
  }

  function next() {
    if (!question || preparingMedia) return;
    const problems = questionIssues(question, issues);
    if (problems.length > 0) {
      onTouched(problems.map((p) => p.target));
      scrollToTarget(problems[0].target);
      return;
    }
    leave(question, "done");
  }

  // A one-tap answer moves on by itself. It waits for the render that has the answer in it, so the same rules as Next judge it, and it
  // stays put when the answer opened something more to fill in ("Agent" asks for the brokerage).
  useEffect(() => {
    if (!advanceFrom || advanceFrom !== stepId) return;
    const timer = window.setTimeout(() => {
      setAdvanceFrom(null);
      if (question && question.fields.length <= 1 && questionIssues(question, issues).length === 0) leave(question, "done");
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
    // `leave` and `question` belong to the render that scheduled this; `issues` is new on every render and must not restart the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceFrom, stepId, attributes]);

  function setField(field: FieldDef, value: string | string[], tapped: boolean) {
    onAttributesChange((prev) => pruneHiddenAttributes(category, transactionType, { ...prev, [field.key]: value }, market.id));
    if (tapped && question?.required && value !== "") setAdvanceFrom(question.id);
  }

  function change(id: string) {
    onEvent("question_back", { field: id });
    goTo(id);
  }

  function back() {
    if (!question) return;
    const all = [...required, ...optional];
    const previous = all[all.findIndex((q) => q.id === question.id) - 1];
    if (previous) change(previous.id);
    else onChangeSubject();
  }

  /** Enter moves to the next empty box on the card, then does what Next does. The map's address search and text areas keep theirs. */
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !["text", "number", "tel", "search"].includes(target.type)) return;
    if (target.closest("#post-field-location")) return;
    event.preventDefault();
    const boxes = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>("input[type=text], input[type=number], input:not([type])"));
    const empty = boxes.slice(boxes.indexOf(target) + 1).find((box) => box.value === "" && box.offsetParent !== null);
    if (empty) empty.focus();
    else next();
  }

  const position = question ? (question.required ? required : optional).findIndex((q) => q.id === question.id) : -1;
  const before = question ? required.slice(0, question.required ? position : required.length).filter((q) => isDone(q)) : [];
  const shownAnswers = showAllAnswers ? before : before.slice(-RECENT_ANSWERS);
  const hiddenAnswers = before.length - shownAnswers.length;
  const otherOpen = question ? required.some((q) => q.id !== question.id && !isDone(q)) : false;
  const nextLabel = preparingMedia
    ? "Preparing media…"
    : backToPreview && !otherOpen
      ? "Done, back to preview"
      : question?.kind === "location" && isDone(question)
        ? "Yes, that's the spot"
        : "Next";

  const checklist = (
    <ul className="m-0 p-0 list-none flex flex-col">
      {required.map((q) => {
        const done = isDone(q);
        const answer = done ? answerOf(q) : "";
        return (
          <li key={q.id} className="border-b border-border last:border-0">
            <button
              type="button"
              onClick={() => change(q.id)}
              aria-current={q.id === stepId ? "step" : undefined}
              className={`w-full min-h-[44px] lg:min-h-[34px] flex items-center gap-2.5 text-left bg-transparent border-0 px-0 py-1 text-[13px] cursor-pointer hover:text-green ${
                q.id === stepId ? "text-green font-bold" : "text-text"
              }`}
            >
              <span
                aria-hidden="true"
                className={`shrink-0 w-[18px] h-[18px] rounded-full border-[1.5px] grid place-items-center text-[11px] leading-none ${
                  done ? "border-green bg-green text-on-green" : "border-border"
                }`}
              >
                {done ? "✓" : ""}
              </span>
              <span className="shrink-0">{q.label}</span>
              {/* Remounted when the answer changes, which replays the short highlight. */}
              <span key={answer} className={`ml-auto min-w-0 truncate rounded px-1 text-muted font-normal ${done ? "guided-answer" : ""}`}>
                {done ? answer : "To do"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const progressBar = (
    <div
      role="progressbar"
      aria-label="Questions answered"
      aria-valuemin={0}
      aria-valuemax={required.length}
      aria-valuenow={doneCount}
      className="h-1.5 rounded-full bg-border overflow-hidden"
    >
      <div className="h-full bg-green transition-[width] motion-reduce:transition-none" style={{ width: `${(doneCount / required.length) * 100}%` }} />
    </div>
  );

  function copyCard() {
    const ideas = noteIdeas(category, market.id);
    const written = note.trim().length >= DESCRIPTION_NOTE_MIN_LENGTH;
    return (
      <div className="flex flex-col gap-4">
        <div>
          <textarea
            aria-label="What would a visitor love about it?"
            value={note}
            maxLength={SELLER_NOTE_MAX_LENGTH}
            rows={3}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder={`e.g. ${ideas.slice(0, 2).join(", ").toLowerCase()}`}
            className={`${fieldClass} resize-y min-h-[84px]`}
          />
          <div className="flex flex-wrap gap-2 mt-2" role="group" aria-label="Ideas to add">
            {ideas
              .filter((idea) => !note.toLowerCase().includes(idea.toLowerCase()))
              .map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => onNoteChange(addNoteIdea(note, idea).slice(0, SELLER_NOTE_MAX_LENGTH))}
                  className="min-h-[44px] sm:min-h-[36px] rounded-full border border-border bg-surface px-3.5 py-1.5 text-[13px] text-text-soft cursor-pointer hover:border-green"
                >
                  + {idea}
                </button>
              ))}
          </div>
          {descriptionIsOwn && written && (
            <p className="text-xs text-muted mt-2 mb-0">
              These words no longer change the description below.{" "}
              <button type="button" onClick={onRewriteDescription} className="bg-transparent border-0 p-0 text-xs text-green font-bold underline cursor-pointer">
                Write it again from them
              </button>
            </p>
          )}
        </div>
        {written || descriptionIsOwn || writeOwn || otherMessages.description ? (
          <>
            {blocks.title}
            {blocks.description}
            {blocks.aiWriter}
          </>
        ) : (
          <button type="button" onClick={() => setWriteOwn(true)} className={`${secondaryButtonClass} self-start min-h-[44px] underline`}>
            I&rsquo;d rather write the whole description myself
          </button>
        )}
      </div>
    );
  }

  function body(q: PostQuestion) {
    switch (q.kind) {
      case "price":
        return blocks.price;
      case "location":
        return <div className="flex flex-col gap-3">{blocks.location}</div>;
      case "photos":
        return <div className="flex flex-col gap-4">{blocks.photos}</div>;
      case "owner_type":
        return blocks.ownerType;
      case "copy":
        return copyCard();
      default:
        return (
          <GuidedFields
            key={q.id}
            fields={q.fields}
            category={category}
            attributes={attributes}
            errors={errors}
            note={fieldNote}
            onField={setField}
            onUnit={(field, unit) =>
              onAttributesChange((prev) => pruneHiddenAttributes(category, transactionType, { ...prev, [`${field.key}Unit`]: unit }, market.id))
            }
          />
        );
    }
  }

  return (
    <div data-guided-post className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:items-start xl:grid-cols-[minmax(0,720px)_340px] xl:gap-10">
      <div className="min-w-0 flex flex-col gap-4">
        {/* Phones and tablets: how far along, and the ad one tap away. From lg both are in the panel beside. */}
        <div className="lg:hidden sticky top-0 sm:top-[68px] z-30 -mx-1 px-1 py-2 bg-[var(--bg)]">
          <div className="flex items-center gap-3 mb-1.5">
            <span className="text-[13px] font-bold text-text">
              {doneCount} of {required.length} done
            </span>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="ml-auto min-h-[44px] rounded-full border border-green bg-surface px-4 text-[13px] font-bold text-green cursor-pointer"
            >
              See your ad
            </button>
          </div>
          {progressBar}
        </div>

        <p className="m-0 text-[13px] text-muted">
          You are posting: <strong className="text-text">{subject}</strong>{" "}
          <button type="button" onClick={onChangeSubject} className="bg-transparent border-0 px-1 py-2 text-[13px] text-green font-bold underline cursor-pointer">
            change
          </button>
        </p>

        {question && blocks.lastAd}

        {before.length > 0 && (
          <div className="flex flex-col gap-2">
            {hiddenAnswers > 0 && (
              <button
                type="button"
                onClick={() => setShowAllAnswers(true)}
                className="self-start min-h-[44px] sm:min-h-0 bg-transparent border-0 p-0 text-[13px] text-green font-bold underline cursor-pointer"
              >
                Show {hiddenAnswers} earlier {hiddenAnswers === 1 ? "answer" : "answers"}
              </button>
            )}
            {shownAnswers.map((q) => (
              <div key={q.id} className="flex items-center gap-3 rounded-xl bg-surface-alt px-3.5 py-2">
                <div className="min-w-0">
                  <div className="text-xs text-muted">{q.prompt}</div>
                  <div className="text-[14px] font-bold text-text break-words">{answerOf(q)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => change(q.id)}
                  aria-label={`Change ${q.label.toLowerCase()}`}
                  className="ml-auto shrink-0 min-h-[44px] bg-transparent border-0 px-1 text-[13px] text-green font-bold underline cursor-pointer"
                >
                  Change
                </button>
              </div>
            ))}
          </div>
        )}

        <div
          ref={cardRef}
          onKeyDown={onKeyDown}
          data-guided-question={stepId}
          className="scroll-mt-[96px] sm:scroll-mt-[164px] lg:scroll-mt-[88px] rounded-2xl border border-border bg-surface p-4 sm:p-6 shadow-sm flex flex-col gap-4"
        >
          <div>
            {question && (
              <div className="text-xs font-bold text-muted mb-1">
                {question.required ? `Question ${position + 1} of ${required.length}` : `Optional, ${position + 1} of ${optional.length}`}
              </div>
            )}
            <h2 ref={headingRef} tabIndex={-1} className="font-lora text-[22px] leading-snug font-semibold text-text m-0 outline-none">
              {question ? question.prompt : "That's everything we need. Is this right?"}
            </h2>
            <p className="m-0 mt-1 text-[13px] text-text-soft">
              {question
                ? question.required
                  ? question.hint
                  : "These details help the right people find your ad. Fill in what applies, or skip."
                : "Check your answers, then see your ad the way buyers will. Nothing goes live until you say so."}
            </p>
          </div>

          {question ? (
            <>
              {body(question)}
              {["brokerage", "owner_type"].map(
                (target) =>
                  otherMessages[target] &&
                  question.targets.includes(target) && (
                    <p key={target} role="alert" className="text-xs text-danger m-0">
                      {otherMessages[target]}
                    </p>
                  ),
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
                <button type="button" onClick={next} disabled={preparingMedia} className={`${primaryButtonClass} min-h-[48px] min-w-[120px]`}>
                  {nextLabel}
                </button>
                {!question.required && (
                  <button type="button" onClick={() => leave(question, "skipped")} className={`${outlineButtonClass} min-h-[48px]`}>
                    Skip
                  </button>
                )}
                {question.kind === "photos" && !isDone(question) && otherOpen && (
                  <button type="button" onClick={() => leave(question, "skipped")} className={`${outlineButtonClass} min-h-[48px]`}>
                    I&rsquo;ll add them later
                  </button>
                )}
                {question.kind === "photos" && onSaveForPhotosLater && (
                  <button
                    type="button"
                    onClick={onSaveForPhotosLater}
                    disabled={savingForPhotosLater || preparingMedia}
                    className={`${outlineButtonClass} min-h-[48px]`}
                  >
                    {savingForPhotosLater ? "Saving your ad…" : "Save my ad, add photos later"}
                  </button>
                )}
                <button type="button" onClick={back} className={`${secondaryButtonClass} min-h-[48px] px-2 ml-auto`}>
                  ← Back
                </button>
              </div>
              {question.kind === "photos" && onSaveForPhotosLater && (
                <p className="m-0 text-[13px] text-text-soft">
                  No photos with you? Save your ad and we&rsquo;ll send you a link to add them. It stays hidden until then.
                </p>
              )}
            </>
          ) : (
            <>
              <dl className="m-0 flex flex-col">
                {[...required, ...optional].map((q) => (
                  <div key={q.id} className="flex items-center gap-3 border-b border-border last:border-0 py-1.5">
                    <dt className="shrink-0 w-[92px] sm:w-[140px] text-[13px] text-muted">{q.label}</dt>
                    <dd className={`m-0 min-w-0 flex-1 text-[14px] break-words ${answerOf(q) ? "font-bold text-text" : "text-muted"}`}>
                      {answerOf(q) || "Not added"}
                    </dd>
                    <dd className="m-0">
                      <button
                        type="button"
                        onClick={() => change(q.id)}
                        aria-label={`${answerOf(q) ? "Change" : "Add"} ${q.label.toLowerCase()}`}
                        className="min-h-[44px] bg-transparent border-0 px-1 text-[13px] text-green font-bold underline cursor-pointer"
                      >
                        {answerOf(q) ? "Change" : "Add"}
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={onPreview} disabled={preparingMedia} className={`${primaryButtonClass} min-h-[48px]`}>
                  {preparingMedia ? "Preparing media…" : "Preview my ad"}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={onUseFullForm} className={`${secondaryButtonClass} min-h-[44px] px-0 underline`}>
            Use the full form instead
          </button>
          {savedLabel && <span className="text-xs text-muted">{savedLabel}</span>}
        </div>
      </div>

      <aside aria-label="Your ad so far" className="hidden lg:flex flex-col gap-4 sticky top-[88px] self-start max-h-[calc(100vh-104px)] overflow-y-auto [scrollbar-width:thin]">
        <div>
          <p className="m-0 mb-2 text-[13px] font-bold text-muted">Your ad so far</p>
          {blocks.card}
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="m-0 mb-2 text-[13px] font-bold text-text">
            {doneCount} of {required.length} done
          </p>
          {progressBar}
          <div className="mt-2">{checklist}</div>
        </div>
      </aside>

      {sheetOpen && (
        <AdSheet onClose={() => setSheetOpen(false)}>
          {blocks.card}
          <div className="mt-4">{checklist}</div>
        </AdSheet>
      )}
    </div>
  );
}

/** The ad so far on a phone: a sheet over the question, closed by "Back to the question", the dim area or Escape. */
function AdSheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // The browser's own modal dialog: it keeps focus inside and gives it back to "See your ad" on closing.
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Your ad so far"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="lg:hidden fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none max-h-[85dvh] overflow-y-auto rounded-t-2xl border-0 bg-surface text-text p-0 backdrop:bg-[var(--modal-scrim)]"
    >
      <div className="p-4 pb-6">
        <div className="flex items-center justify-between mb-3">
          <strong className="text-[15px]">Your ad so far</strong>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] bg-transparent border-0 text-muted cursor-pointer">
            <Icon name="close" />
          </button>
        </div>
        {children}
        <button type="button" onClick={onClose} className={`${primaryButtonClass} w-full min-h-[48px] mt-4`}>
          Back to the question
        </button>
      </div>
    </dialog>
  );
}
