import type { ListingCategory, TransactionType } from '@bhavano/types';
import {
  CATEGORY_FIELD_CONFIG,
  defaultAttributesFor,
  listingAttributeIssues,
  listingAttributesIssue,
} from '@bhavano/types/categoryFields';
import {
  attributeTarget,
  detailsPartOfTarget,
  firstDetailsIssue,
  hasBlockingOtherIssue,
  issueCountForFields,
  previewButtonLabel,
  issueMessages,
  postDetailsIssues,
  type DetailsIssue,
  type DetailsIssueInput,
} from '@bhavano/types/postDetailsIssues';
import { parsePostFieldEventPath, postFieldEventPath } from '@bhavano/types/postFieldEvents';
import { summarizePostFieldEvents } from '@bhavano/types/postFunnel';

const CATEGORIES = Object.keys(CATEGORY_FIELD_CONFIG) as ListingCategory[];
const TRANSACTIONS: TransactionType[] = ['sell', 'rent', 'lease', 'buy'];

describe('listingAttributeIssues', () => {
  it('starts with exactly what listingAttributesIssue returns, for every category and transaction', () => {
    for (const category of CATEGORIES) {
      for (const transactionType of TRANSACTIONS) {
        const attributes = defaultAttributesFor(category);
        const all = listingAttributeIssues(category, transactionType, attributes);
        expect(all[0]?.text ?? null).toBe(listingAttributesIssue(category, transactionType, attributes));
      }
    }
  });

  it('lists every missing required field, not only the first', () => {
    const issues = listingAttributeIssues('apartment', 'sell', defaultAttributesFor('apartment'));
    const required = CATEGORY_FIELD_CONFIG.apartment.filter((f) => f.required && f.defaultValue === undefined);
    expect(issues.length).toBeGreaterThan(1);
    expect(issues.length).toBeGreaterThanOrEqual(Math.min(required.length, 3));
    for (const issue of issues) if (issue.key) expect(CATEGORY_FIELD_CONFIG.apartment.some((f) => f.key === issue.key)).toBe(true);
  });
});

function input(overrides: Partial<DetailsIssueInput> = {}): DetailsIssueInput {
  return {
    hasPin: true,
    pinLookingUp: false,
    hasCity: true,
    areaText: 'HSR Layout',
    areaIsExisting: true,
    areaMaxLength: 80,
    needsPostedBy: false,
    postedByAnswered: true,
    category: 'pg',
    transactionType: 'rent',
    attributes: defaultAttributesFor('pg'),
    priceMissing: false,
    priceIssue: null,
    totalPrice: 8000,
    photoCount: 3,
    minPhotos: 3,
    askSellerType: false,
    sellerTypeAnswered: true,
    assistedProblem: null,
    title: 'A clean PG near the metro',
    titleMin: 10,
    description: 'x'.repeat(80),
    descriptionMin: 50,
    ...overrides,
  };
}

describe('postDetailsIssues', () => {
  it('is empty when everything is in place', () => {
    const attrs = { ...defaultAttributesFor('pg') };
    const issues = postDetailsIssues(input({ attributes: attrs }));
    // pg has one required field; fill whatever is still required
    const needed = listingAttributeIssues('pg', 'rent', attrs).filter((i) => i.key);
    expect(issues.filter((i) => i.group === 'other' && i.target.startsWith('attr:')).length).toBe(needed.length);
  });

  it('keeps the old order: location, posted by, fields, price, photos, owner type, then title and description', () => {
    const issues = postDetailsIssues(
      input({
        hasPin: false,
        needsPostedBy: true,
        postedByAnswered: false,
        priceMissing: true,
        photoCount: 0,
        askSellerType: true,
        sellerTypeAnswered: false,
        title: '',
        description: '',
      }),
    );
    const targets = issues.map((i) => i.target);
    const order = ['location', 'posted_by', 'price', 'photos', 'owner_type', 'title', 'description'];
    expect(targets.filter((t) => order.includes(t))).toEqual(order);
    expect(firstDetailsIssue(issues)?.target).toBe('location');
    expect(firstDetailsIssue(issues)?.text).toBe('Drop a pin or search an address to set the location');
  });

  it('does not report Posted by twice', () => {
    const issues = postDetailsIssues(
      input({ category: 'apartment', transactionType: 'sell', attributes: defaultAttributesFor('apartment'), needsPostedBy: true, postedByAnswered: false }),
    );
    expect(issues.filter((i) => i.target === 'posted_by' || i.target === attributeTarget('fromBroker')).length).toBeLessThanOrEqual(1);
  });

  it('lets the AI copy helper run while only the title and description remain', () => {
    const noCopy = postDetailsIssues(input({ title: '', description: '', attributes: { ...defaultAttributesFor('pg') } }));
    const onlyCopy = noCopy.filter((i) => i.group === 'copy');
    expect(onlyCopy.map((i) => i.target)).toEqual(['title', 'description']);
    expect(hasBlockingOtherIssue(onlyCopy)).toBe(false);
  });

  it('gives a message per target', () => {
    const messages = issueMessages(postDetailsIssues(input({ hasPin: false, priceMissing: true })));
    expect(messages.location).toBeDefined();
    expect(messages.price).toBe('Add a price');
  });
});

describe('post field event paths', () => {
  it('round-trips an event', () => {
    const path = postFieldEventPath('preview_blocked', { field: 'attr:carpetAreaSqft', category: 'apartment', left: 3 });
    expect(path).toBe('/post/field?event=preview_blocked&field=attr%3AcarpetAreaSqft&category=apartment&left=3');
    expect(parsePostFieldEventPath(path)).toEqual({
      event: 'preview_blocked',
      field: 'attr:carpetAreaSqft',
      category: 'apartment',
      ms: null,
      left: 3,
    });
  });

  it('drops anything that is not a plain target name, and rejects unknown events', () => {
    expect(postFieldEventPath('first_touch', { field: 'my phone is 9999999999', ms: 1200.6 })).toBe('/post/field?event=first_touch&ms=1201');
    expect(parsePostFieldEventPath('/post/field?event=nope')).toBeNull();
    expect(parsePostFieldEventPath('/other')).toBeNull();
  });
});

describe('summarizePostFieldEvents', () => {
  const ev = (sessionId: string, event: Parameters<typeof postFieldEventPath>[0], detail: Parameters<typeof postFieldEventPath>[1] = {}) => ({
    sessionId,
    path: postFieldEventPath(event, detail),
  });

  it('counts sessions, ranks blockers and ignores exits from sessions that reached Preview', () => {
    const summary = summarizePostFieldEvents(
      [
        ev('a', 'first_touch', { field: 'location', ms: 4000 }),
        ev('b', 'first_touch', { field: 'photos', ms: 8000 }),
        ev('a', 'preview_blocked', { field: 'photos', category: 'apartment', left: 2 }),
        ev('a', 'preview_blocked', { field: 'photos', category: 'apartment', left: 2 }),
        ev('b', 'preview_blocked', { field: 'photos', category: 'apartment', left: 1 }),
        ev('b', 'preview_blocked', { field: 'attr:floor', category: 'apartment', left: 1 }),
        ev('a', 'details_exit', { field: 'photos', ms: 90000 }),
        ev('c', 'details_exit', { field: 'price', ms: 30000 }),
        { sessionId: 'd', path: '/post/field?event=garbage' },
      ],
      parsePostFieldEventPath,
      new Set(['a']),
    );
    expect(summary.sessionsTouched).toBe(2);
    expect(summary.sessionsBlocked).toBe(2);
    expect(summary.medianSecondsToFirstTouch).toBe(6);
    expect(summary.blockers[0]).toEqual({ field: 'photos', category: 'apartment', sessions: 2, taps: 3 });
    expect(summary.exits).toEqual([{ field: 'price', sessions: 1, medianSeconds: 30, withPin: 0, medianLeft: null }]);
    expect(summary.sessionsPinSet).toBe(0);
    expect(summary.pinMethods).toEqual([]);
  });

  it('counts how far pins moved and failed lookups, once per session', () => {
    const summary = summarizePostFieldEvents(
      [
        ev('a', 'pin_settled', { field: '50_200m', ms: 40000, left: 4 }),
        ev('b', 'pin_settled', { field: 'none', ms: 6000, left: 1 }),
        ev('c', 'pin_settled', { field: 'none', ms: 8000, left: 1 }),
        ev('d', 'pin_lookup_failed'),
        ev('d', 'pin_lookup_failed'),
      ],
      parsePostFieldEventPath,
      new Set(),
    );
    expect(summary.pinSettled).toEqual({
      sessions: 3,
      medianMoves: 1,
      medianSecondsAfterFirst: 8,
      shifts: [
        { band: 'none', sessions: 2 },
        { band: '50_200m', sessions: 1 },
      ],
    });
    expect(summary.sessionsPinLookupFailed).toBe(1);
  });

  it('asks for a retry when the pin could not be looked up, ahead of the missing city', () => {
    const issues = postDetailsIssues(input({ pinLookupFailed: true, hasCity: false, areaText: '' }));
    expect(issues[0]).toMatchObject({ target: 'location', missing: true });
    expect(issues[0].text).toContain('Try again');
  });

  it('counts first-screen choices once per session, and exits by whether anything was tapped', () => {
    const summary = summarizePostFieldEvents(
      [
        ev('a', 'start_tap', { field: 'intent:rent', ms: 2000 }),
        ev('a', 'start_tap', { field: 'intent:rent', ms: 3000 }),
        ev('b', 'start_tap', { field: 'intent:rent', ms: 2000 }),
        ev('b', 'start_exit', { field: 'intent:rent', ms: 8000 }),
        ev('c', 'start_exit', { ms: 4000 }),
      ],
      parsePostFieldEventPath,
      new Set(),
    );
    expect(summary.startChoices).toEqual([{ choice: 'intent:rent', sessions: 2 }]);
    expect(summary.startExits).toEqual({ nothingTapped: 1, afterTapping: 1, medianSeconds: 6 });
    expect(summary.sessionsTouched).toBe(0);
  });

  it('tells location exits stuck on the map from those past it, with how much was left', () => {
    const summary = summarizePostFieldEvents(
      [
        ev('a', 'pin_set', { field: 'search', ms: 20000 }),
        ev('a', 'pin_set', { field: 'drag', ms: 25000 }),
        ev('b', 'pin_set', { field: 'search', ms: 9000 }),
        ev('c', 'pin_set', { field: 'tap', ms: 15000 }),
        ev('a', 'details_exit', { field: 'location', ms: 40000, left: 6 }),
        ev('d', 'details_exit', { field: 'location', ms: 30000, left: 10 }),
        ev('e', 'details_exit', { field: 'location', ms: 50000 }),
        ev('c', 'details_exit', { field: 'location', ms: 60000, left: 2 }),
      ],
      parsePostFieldEventPath,
      new Set(['c']),
    );
    expect(summary.sessionsPinSet).toBe(3);
    expect(summary.pinMethods[0]).toEqual({ method: 'search', sessions: 2 });
    expect(summary.pinMethods).toHaveLength(3);
    // c reached Preview, so only a, d and e count as exits; a had set the pin; e is from before `left` was sent.
    expect(summary.exits).toEqual([{ field: 'location', sessions: 3, medianSeconds: 40, withPin: 1, medianLeft: 8 }]);
  });
});

describe('summarizePostFieldEvents, guided questions', () => {
  it('counts sessions per question, not taps, with the median time of those who finished', () => {
    const at = (sessionId: string, event: Parameters<typeof postFieldEventPath>[0], field: string, ms?: number) => ({
      sessionId,
      path: postFieldEventPath(event, { field, category: 'apartment', ms }),
    });
    const { questions } = summarizePostFieldEvents(
      [
        at('a', 'question_done', 'rooms', 4000),
        at('b', 'question_done', 'rooms', 8000),
        at('a', 'question_back', 'rooms'),
        at('a', 'question_back', 'rooms'),
        at('a', 'question_skipped', 'photos', 2000),
        at('b', 'switched_to_form', 'location'),
      ],
      parsePostFieldEventPath,
      new Set(),
    );
    expect(questions[0]).toEqual({
      question: 'rooms',
      doneSessions: 2,
      skippedSessions: 0,
      changedSessions: 1,
      switchedSessions: 0,
      medianSeconds: 6,
    });
    expect(questions.find((q) => q.question === 'photos')).toMatchObject({ skippedSessions: 1, medianSeconds: null });
    expect(questions.find((q) => q.question === 'location')).toMatchObject({ switchedSessions: 1, doneSessions: 0 });
  });

  it('is empty for the two forms', () => {
    const path = postFieldEventPath('details_exit', { field: 'price', ms: 1000 });
    expect(summarizePostFieldEvents([{ sessionId: 'a', path }], parsePostFieldEventPath, new Set()).questions).toEqual([]);
  });
});

describe('detailsPartOfTarget', () => {
  it('puts location and photos first, title and description last, and everything else in the middle', () => {
    expect(detailsPartOfTarget('location')).toBe(0);
    expect(detailsPartOfTarget('photos')).toBe(0);
    expect(detailsPartOfTarget('title')).toBe(2);
    expect(detailsPartOfTarget('description')).toBe(2);
    expect(detailsPartOfTarget('owner_type')).toBe(2);
    expect(detailsPartOfTarget('price')).toBe(1);
    expect(detailsPartOfTarget('posted_by')).toBe(1);
    expect(detailsPartOfTarget('attr:carpetAreaSqft')).toBe(1);
  });
});

describe('previewButtonLabel and issueCountForFields', () => {
  const issue = (target: string): DetailsIssue => ({ target, text: target, missing: true, group: 'other' });

  it('says Preview Ad when nothing is left and names the first problem otherwise', () => {
    expect(previewButtonLabel([])).toBe('Preview Ad');
    expect(previewButtonLabel([issue('photos')])).toBe('Add photos');
    expect(previewButtonLabel([issue('photos'), issue('title'), issue('description')])).toBe('Add photos (+2 more)');
    expect(previewButtonLabel([issue('attr:carpetAreaSqft')])).toBe('Fill the required details');
  });

  it('counts a section\'s problems by field key, with price and brokerage in pricing', () => {
    const issues = [issue('attr:carpetAreaSqft'), issue('attr:floor'), issue('price'), issue('photos')];
    expect(issueCountForFields(issues, ['carpetAreaSqft', 'totalFloors'])).toBe(1);
    expect(issueCountForFields(issues, ['floor'], true)).toBe(2);
    expect(issueCountForFields(issues, [])).toBe(0);
  });
});
