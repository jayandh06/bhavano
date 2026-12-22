import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  AccessibilityInfo,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import type { AreaUnit } from "@bhavano/types/areaUnit";
import { pruneHiddenAttributes, type FieldDef } from "@bhavano/types/categoryFields";
import {
  addNoteIdea,
  GUIDED_SUMMARY,
  guidedNext,
  guidedStep,
  noteIdeas,
  optionalAnswerText,
  type GuidedProgress,
} from "@bhavano/types/guidedPost";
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
import { useMarket } from "../../lib/market";
import { useTabBarHeight } from "../../lib/tabBarHeight";
import { useAppTheme } from "../../theme/ThemeContext";
import { Icon } from "../Icon";
import { GuidedFields } from "./GuidedFields";

type Attributes = Record<string, string | string[]>;

/** Answers shown above the question on screen before they fold away. */
const RECENT_ANSWERS = 2;
/** Long enough to see the choice you tapped turn green, short enough not to wait for it. */
const AUTO_ADVANCE_MS = 220;

/**
 * The guided version of the Details step: one question at a time, with the ad filling in behind "See your ad". The phone's version of the
 * website's GuidedPostFlow, asking the same questions by the same rules (packages/types: postQuestions, guidedPost).
 * docs/plans/mobile-guided-posting.md.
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
  messages,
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
  blocks,
  savedLabel,
  scrollRef,
  contentTopRef,
  backRef,
  onScrollToTarget,
  onTouchStart,
  onTouched,
  onOpenOptions,
  onQuestion,
  onEvent,
  onChangeSubject,
  onUseFullForm,
  onPreview,
}: {
  category: ListingCategory;
  transactionType: TransactionType;
  /** "Apartment, for rent". */
  subject: string;
  attributes: Attributes;
  onAttributesChange: (updater: (prev: Attributes) => Attributes) => void;
  issues: DetailsIssue[];
  /** Messages on screen, by issue target. */
  messages: Record<string, string>;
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
  blocks: {
    /** The "we restored your ad" notice. */
    notice: ReactNode;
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
  /** The wizard's own, so its scroll-to-a-problem works here too. */
  scrollRef: RefObject<ScrollViewInstance | null>;
  contentTopRef: RefObject<ViewInstance | null>;
  /** Filled in here with what the header arrow and Android's back button do. */
  backRef: RefObject<(() => void) | null>;
  onScrollToTarget: (target: string) => void;
  onTouchStart: () => boolean;
  onTouched: (targets: string[]) => void;
  onOpenOptions: (field: FieldDef) => void;
  onQuestion: (id: string) => void;
  onEvent: (event: PostFieldEvent, detail: { field: string; ms?: number; left?: number }) => void;
  onChangeSubject: () => void;
  onUseFullForm: () => void;
  onPreview: () => void;
}) {
  const market = useMarket();
  const { colors } = useAppTheme();
  const tabBarHeight = useTabBarHeight();
  const input = { category, transactionType, attributes, marketId: market.id, askSellerType };
  const required = requiredPostQuestions(input);
  const optional = optionalPostQuestions(input);
  const all = [...required, ...optional];
  const isDone = (q: PostQuestion) =>
    questionIssues(q, issues).length === 0 && !(q.kind === "price" && priceEmpty && !progress.answered.includes(q.id));
  const doneCount = required.filter(isDone).length;
  const step = guidedStep({ progress, required, optional, isDone });
  const stepId = step === GUIDED_SUMMARY ? GUIDED_SUMMARY : step.id;
  const question = step === GUIDED_SUMMARY ? null : step;
  const answerOf = (q: PostQuestion) =>
    q.required ? (answers[q.id] ?? questionAnswerText(q, attributes, market.id)) : optionalAnswerText(q, attributes, market.id);
  const heading = question ? question.prompt : "That's everything we need. Is this right?";

  const cardRef = useRef<ViewInstance | null>(null);
  const viewportRef = useRef(0);
  const sheetRef = useRef<BottomSheetModal>(null);
  const shownAtRef = useRef(0);
  const [barHeight, setBarHeight] = useState(0);
  const [advanceFrom, setAdvanceFrom] = useState<string | null>(null);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [writeOwn, setWriteOwn] = useState(false);

  const pinnedId = progress.current;
  // Pin the question that was worked out, so that finishing it does not swap it for the next one mid-word.
  useEffect(() => {
    if (pinnedId !== stepId) onProgressChange((prev) => ({ ...prev, current: stepId }));
  }, [pinnedId, stepId, onProgressChange]);

  // A new question starts with its card in view, and is read out.
  const lastShownRef = useRef<string | null>(null);
  useEffect(() => {
    shownAtRef.current = Date.now();
    onQuestion(stepId);
    const first = lastShownRef.current === null;
    if (lastShownRef.current === stepId) return;
    lastShownRef.current = stepId;
    if (first) return;
    AccessibilityInfo.announceForAccessibility(heading);
    // Once the new card has been laid out. Most fit on screen under the answers above them; a long one starts at its heading.
    const timer = setTimeout(() => {
      const top = contentTopRef.current;
      const card = cardRef.current;
      if (!top || !card) return;
      top.measureInWindow((_tx, topY) => {
        card.measureInWindow((_x, cardY, _w, cardHeight) => {
          const at = cardY - topY;
          scrollRef.current?.scrollTo({ y: at + cardHeight + 16 <= viewportRef.current ? 0 : Math.max(0, at), animated: false });
        });
      });
    }, 60);
    return () => clearTimeout(timer);
    // Only when the question changes: `onQuestion` is a fresh function on every render of the wizard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepId]);

  function goTo(id: string) {
    Keyboard.dismiss();
    setShowAllAnswers(false);
    if (sheetOpen) sheetRef.current?.dismiss();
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
    Keyboard.dismiss();
    setAdvanceFrom(null);
    setShowAllAnswers(false);
    if (backToPreview && !putOff && left === 0) {
      onProgressChange((prev) => ({ ...prev, answered, deferred, current: GUIDED_SUMMARY }));
      onPreview();
      return;
    }
    const next = guidedNext({ from, deferred, answered, required, optional, isDone });
    onProgressChange((prev) => ({ ...prev, answered, deferred, current: next }));
  }

  function next() {
    if (!question) return;
    const problems = questionIssues(question, issues);
    if (problems.length > 0) {
      onTouched(problems.map((p) => p.target));
      onScrollToTarget(problems[0].target);
      return;
    }
    leave(question, "done");
  }

  // A one-tap answer moves on by itself. It waits for the render that has the answer in it, so the same rules as Next judge it, and it
  // stays put when the answer opened something more to fill in ("Agent" asks for the brokerage).
  useEffect(() => {
    if (!advanceFrom || advanceFrom !== stepId) return;
    const timer = setTimeout(() => {
      setAdvanceFrom(null);
      if (question && question.fields.length <= 1 && questionIssues(question, issues).length === 0) leave(question, "done");
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
    // `leave` and `question` belong to the render that scheduled this; `issues` is new on every render and must not restart the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceFrom, stepId, attributes]);

  function setField(field: FieldDef, value: string | string[], tapped: boolean) {
    onAttributesChange((prev) => pruneHiddenAttributes(category, transactionType, { ...prev, [field.key]: value }, market.id));
    if (tapped && question?.required && value !== "") setAdvanceFrom(question.id);
  }

  function setUnit(field: FieldDef, unit: AreaUnit) {
    onAttributesChange((prev) => pruneHiddenAttributes(category, transactionType, { ...prev, [`${field.key}Unit`]: unit }, market.id));
  }

  function change(id: string) {
    onEvent("question_back", { field: id });
    goTo(id);
  }

  /** The bar's Back, the header arrow and Android's back button. */
  function back() {
    if (sheetOpen) {
      sheetRef.current?.dismiss();
      return;
    }
    const previous = question ? all[all.findIndex((q) => q.id === question.id) - 1] : all[all.length - 1];
    if (previous) change(previous.id);
    else onChangeSubject();
  }
  // Every render: it has to act on the question now on screen.
  useEffect(() => {
    backRef.current = back;
    return () => {
      backRef.current = null;
    };
  });

  const position = question ? (question.required ? required : optional).findIndex((q) => q.id === question.id) : -1;
  const before = question ? required.slice(0, question.required ? position : required.length).filter((q) => isDone(q)) : [];
  const shownAnswers = showAllAnswers ? before : before.slice(-RECENT_ANSWERS);
  const hiddenAnswers = before.length - shownAnswers.length;
  const otherOpen = question ? required.some((q) => q.id !== question.id && !isDone(q)) : false;
  const nextLabel = !question
    ? "Preview my ad"
    : backToPreview && !otherOpen
      ? "Done, back to preview"
      : question.kind === "location" && isDone(question)
        ? "Yes, that's the spot"
        : "Next";
  const skipLabel = !question
    ? null
    : !question.required
      ? "Skip"
      : question.kind === "photos" && !isDone(question) && otherOpen
        ? "Add them later"
        : null;

  function link(label: string, onPress: () => void, accessibilityLabel = label) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={styles.link}>
        <Text style={{ color: colors.green, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" }}>{label}</Text>
      </Pressable>
    );
  }

  function copyCard() {
    const ideas = noteIdeas(category, market.id);
    const written = note.trim().length >= DESCRIPTION_NOTE_MIN_LENGTH;
    return (
      <View style={{ gap: 16 }}>
        <View style={{ gap: 10 }}>
          <TextInput
            accessibilityLabel="What would a visitor love about it?"
            value={note}
            maxLength={SELLER_NOTE_MAX_LENGTH}
            onChangeText={onNoteChange}
            multiline
            textAlignVertical="top"
            placeholder={`e.g. ${ideas.slice(0, 2).join(", ").toLowerCase()}`}
            placeholderTextColor={colors.muted}
            style={[styles.note, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {ideas
              .filter((idea) => !note.toLowerCase().includes(idea.toLowerCase()))
              .map((idea) => (
                <Pressable
                  key={idea}
                  accessibilityRole="button"
                  accessibilityLabel={`Add: ${idea}`}
                  onPress={() => onNoteChange(addNoteIdea(note, idea).slice(0, SELLER_NOTE_MAX_LENGTH))}
                  style={[styles.idea, { borderColor: colors.border, backgroundColor: colors.surface }]}
                >
                  <Text style={{ color: colors.textSoft, fontSize: 13 }}>+ {idea}</Text>
                </Pressable>
              ))}
          </View>
          {descriptionIsOwn && written && (
            <View>
              <Text style={{ color: colors.muted, fontSize: 12 }}>These words no longer change the description below.</Text>
              {link("Write it again from them", onRewriteDescription)}
            </View>
          )}
        </View>
        {written || descriptionIsOwn || writeOwn || messages.description ? (
          <>
            {blocks.title}
            {blocks.description}
            {blocks.aiWriter}
          </>
        ) : (
          link("I'd rather write the whole description myself", () => setWriteOwn(true))
        )}
      </View>
    );
  }

  function body(q: PostQuestion) {
    switch (q.kind) {
      case "price":
        return blocks.price;
      case "location":
        return blocks.location;
      case "photos":
        return blocks.photos;
      case "owner_type":
        return blocks.ownerType;
      case "copy":
        return copyCard();
      default:
        return (
          <GuidedFields
            fields={q.fields}
            category={category}
            attributes={attributes}
            errors={messages}
            note={fieldNote}
            onField={setField}
            onUnit={setUnit}
            onOpenOptions={onOpenOptions}
            onFieldDone={(key) => onTouched([`attr:${key}`])}
          />
        );
    }
  }

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );

  return (
    <View style={{ flex: 1 }} onStartShouldSetResponderCapture={onTouchStart}>
      {/* How far along, and the ad one tap away: outside the scroll, so both stay put. */}
      <View style={[styles.top, { borderBottomColor: colors.border, backgroundColor: colors.bg }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={{ flex: 1, color: colors.text, fontSize: 13.5, fontWeight: "700" }}>
            {doneCount} of {required.length} done
          </Text>
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              setSheetOpen(true);
              sheetRef.current?.present();
            }}
            accessibilityRole="button"
            style={[styles.seeAd, { borderColor: colors.green, backgroundColor: colors.surface }]}
          >
            <Text style={{ color: colors.green, fontSize: 13, fontWeight: "700" }}>See your ad</Text>
          </Pressable>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Questions answered"
          accessibilityValue={{ min: 0, max: required.length, now: doneCount }}
          style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" }}
        >
          <View style={{ height: 6, backgroundColor: colors.green, width: `${(doneCount / required.length) * 100}%` }} />
        </View>
      </View>

      <KeyboardAwareScrollView
        ref={scrollRef as never /* the library types this ref as `never` on React Native 0.88 */}
        style={{ flex: 1 }}
        onLayout={(e) => {
          viewportRef.current = e.nativeEvent.layout.height;
        }}
        // Lifts a focused box clear of the bar as well as the keyboard.
        bottomOffset={barHeight + 16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 10 }}
      >
        <View ref={contentTopRef} collapsable={false} />
        {blocks.notice}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            You are posting: <Text style={{ color: colors.text, fontWeight: "700" }}>{subject}</Text>
          </Text>
          {link("change", onChangeSubject, "Change what you are posting")}
        </View>

        {question && blocks.lastAd}

        {hiddenAnswers > 0 &&
          link(`Show ${hiddenAnswers} earlier ${hiddenAnswers === 1 ? "answer" : "answers"}`, () => setShowAllAnswers(true))}
        {shownAnswers.map((q) => (
          <View key={q.id} style={[styles.answer, { backgroundColor: colors.surfaceAlt }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{q.prompt}</Text>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>{answerOf(q)}</Text>
            </View>
            {link("Change", () => change(q.id), `Change ${q.label.toLowerCase()}`)}
          </View>
        ))}

        <View ref={cardRef} collapsable={false} style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={{ gap: 4 }}>
            {question && (
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "700" }}>
                {question.required ? `Question ${position + 1} of ${required.length}` : `Optional, ${position + 1} of ${optional.length}`}
              </Text>
            )}
            <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 21, lineHeight: 27, fontWeight: "700" }}>
              {heading}
            </Text>
            {(!question || !question.required || question.hint) && (
              <Text style={{ color: colors.textSoft, fontSize: 13, lineHeight: 18 }}>
                {question
                  ? question.required
                    ? question.hint
                    : "These details help the right people find your ad. Fill in what applies, or skip."
                  : "Check your answers, then see your ad the way buyers will. Nothing goes live until you say so."}
              </Text>
            )}
          </View>

          {question ? (
            <>
              <View key={question.id}>{body(question)}</View>
              {["brokerage", "owner_type"].map(
                (target) =>
                  messages[target] &&
                  question.targets.includes(target) && (
                    <Text key={target} accessibilityRole="alert" style={{ color: "#c0554b", fontSize: 12.5 }}>
                      {messages[target]}
                    </Text>
                  ),
              )}
            </>
          ) : (
            <View>
              {all.map((q) => {
                const answer = answerOf(q);
                return (
                  <View key={q.id} style={[styles.row, { borderTopColor: colors.border }]}>
                    <Text style={{ width: 92, color: colors.muted, fontSize: 13 }}>{q.label}</Text>
                    <Text style={{ flex: 1, color: answer ? colors.text : colors.muted, fontWeight: answer ? "700" : "400", fontSize: 14 }}>
                      {answer || "Not added"}
                    </Text>
                    {link(answer ? "Change" : "Add", () => change(q.id), `${answer ? "Change" : "Add"} ${q.label.toLowerCase()}`)}
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14 }}>
          {link("Use the full form instead", onUseFullForm)}
          {savedLabel && <Text style={{ color: colors.muted, fontSize: 12 }}>{savedLabel}</Text>}
        </View>
      </KeyboardAwareScrollView>

      {/* Rides up with the keyboard, less the tab bar that sits below this screen (see lib/tabBarHeight.ts). */}
      <KeyboardStickyView offset={{ closed: 0, opened: tabBarHeight }}>
        <View
          onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
          style={[styles.bar, { borderTopColor: colors.border, backgroundColor: colors.bg }]}
        >
          <Pressable onPress={back} accessibilityRole="button" style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>Back</Text>
          </Pressable>
          {question && skipLabel && (
            <Pressable
              onPress={() => leave(question, "skipped")}
              accessibilityRole="button"
              style={[styles.button, { borderWidth: 1, borderColor: colors.green }]}
            >
              <Text style={{ color: colors.green, fontSize: 14, fontWeight: "700" }}>{skipLabel}</Text>
            </Pressable>
          )}
          <Pressable
            onPress={question ? next : onPreview}
            accessibilityRole="button"
            style={[styles.button, { flex: 1, backgroundColor: colors.green }]}
          >
            <Text style={{ color: colors.onGreen, fontSize: 15, fontWeight: "700", textAlign: "center" }}>{nextLabel}</Text>
          </Pressable>
        </View>
      </KeyboardStickyView>

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={["85%"]}
        enableDynamicSizing={false}
        backgroundStyle={{ backgroundColor: colors.surface }}
        backdropComponent={renderBackdrop}
        onDismiss={() => setSheetOpen(false)}
      >
        <BottomSheetScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: "700" }}>Your ad so far</Text>
            <Pressable
              onPress={() => sheetRef.current?.dismiss()}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>
          {blocks.card}
          <View>
            {required.map((q) => {
              const done = isDone(q);
              const current = q.id === stepId;
              return (
                <Pressable
                  key={q.id}
                  onPress={() => change(q.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${q.label}: ${done ? answerOf(q) : "to do"}`}
                  style={[styles.row, { borderTopColor: colors.border }]}
                >
                  <View style={[styles.tick, { borderColor: done ? colors.green : colors.border, backgroundColor: done ? colors.green : "transparent" }]}>
                    {done && <Icon name="check" size={11} color={colors.onGreen} />}
                  </View>
                  <Text style={{ color: current ? colors.green : colors.text, fontSize: 14, fontWeight: current ? "700" : "400" }}>{q.label}</Text>
                  <Text style={{ flex: 1, textAlign: "right", color: colors.muted, fontSize: 13 }} numberOfLines={1}>
                    {done ? answerOf(q) : "To do"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => sheetRef.current?.dismiss()}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: colors.green }]}
          >
            <Text style={{ color: colors.onGreen, fontSize: 15, fontWeight: "700" }}>Back to the question</Text>
          </Pressable>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 8, borderBottomWidth: 1 },
  seeAd: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 22, paddingHorizontal: 16 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  answer: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 16 },
  row: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  tick: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  note: { minHeight: 88, borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 16 },
  idea: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 22, paddingHorizontal: 14 },
  bar: { flexDirection: "row", gap: 10, borderTopWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  button: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 8, paddingHorizontal: 18 },
});
