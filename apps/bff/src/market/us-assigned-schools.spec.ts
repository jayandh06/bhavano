import {
  SCHOOL_FIELD_KEYS,
  schoolNameIssue,
  schoolNamesToReview,
  withoutSchoolAnswers,
} from '@bhavano/types/assignedSchools';
import { categoryFieldsFor, groupFieldsBySection, listingAttributeIssues, listingCompleteness } from '@bhavano/types/categoryFields';
import { MARKETS } from '@bhavano/types/market';

/** The schools a US poster states (docs/plans/us-assigned-schools.md): names only and optional; asked in the US, never in India. */

const HOMES = ['house', 'townhouse', 'condo', 'apartment', 'manufactured'] as const;
const keysOf = (category: Parameters<typeof categoryFieldsFor>[0], market: 'in' | 'us') => categoryFieldsFor(category, market).map((f) => f.key);

/** Runs with the US switch set as given (on by default), whatever the shipped setting is. */
function switchedOn<T>(run: () => T, on = true): T {
  const was = MARKETS.us.assignedSchools;
  MARKETS.us.assignedSchools = on;
  try {
    return run();
  } finally {
    MARKETS.us.assignedSchools = was;
  }
}

describe('the switch', () => {
  it('is on in the US and off in India as shipped', () => {
    expect([MARKETS.in.assignedSchools, MARKETS.us.assignedSchools]).toEqual([false, true]);
    for (const category of HOMES) expect(keysOf(category, 'us')).toEqual(expect.arrayContaining([...SCHOOL_FIELD_KEYS]));
  });

  it('asks about the four on US homes when on, and goes back when off', () => {
    switchedOn(() => {
      for (const category of HOMES) expect(keysOf(category, 'us')).toEqual(expect.arrayContaining([...SCHOOL_FIELD_KEYS]));
    });
    switchedOn(() => expect(keysOf('house', 'us')).not.toContain('highSchool'), false);
  });

  it('never asks about them on other US categories or in India', () => {
    switchedOn(() => {
      for (const category of MARKETS.us.categories.filter((c) => !(HOMES as readonly string[]).includes(c))) {
        for (const key of SCHOOL_FIELD_KEYS) expect(keysOf(category, 'us')).not.toContain(key);
      }
      for (const category of MARKETS.in.categories) {
        for (const key of SCHOOL_FIELD_KEYS) expect(keysOf(category, 'in')).not.toContain(key);
      }
    });
  });
});

describe('in the form', () => {
  it('is its own optional section after the property details, for sale and rent', () => {
    switchedOn(() => {
      const labels = groupFieldsBySection(categoryFieldsFor('house', 'us'), 'us').map((s) => s.section);
      expect(labels.indexOf('schools')).toBe(labels.indexOf('basics') + 1);
      const fields = categoryFieldsFor('house', 'us').filter((f) => f.section === 'schools');
      expect(fields.every((f) => !f.required && !f.transactionTypes && f.maxLength === 80)).toBe(true);
    });
  });

  it('is never nudged for', () => {
    switchedOn(() => {
      expect(listingCompleteness('house', 'sell', {}, 'us').missing.join(' ')).not.toMatch(/school/i);
    });
  });

  it('reports a bad name against its own box', () => {
    switchedOn(() => {
      const issues = listingAttributeIssues('house', 'sell', { highSchool: 'see www.example.com' }, undefined, 'us');
      expect(issues.filter((i) => i.key === 'highSchool')).toHaveLength(1);
    });
  });
});

describe('a school name', () => {
  it.each(['Austin ISD', 'Anderson High School', "St. Mary's Elementary", 'P.S. 118 (Maurice Sendak)', 'Lincoln Middle/High', 'Escuela Peña #2', ''])(
    'accepts %j',
    (name) => expect(schoolNameIssue('High school', name)).toBeNull(),
  );

  it.each(['x'.repeat(81), 'www.example.com', 'Visit greatschools.org', 'me@example.com', 'https://example.com', 'Line\nbreak', 'A+ School', 42, ['a']])(
    'refuses %j',
    (name) => expect(schoolNameIssue('High school', name)).not.toBeNull(),
  );

  it('flags praise for an admin without refusing it', () => {
    for (const name of ['Anderson High 10/10', 'Top rated Anderson', 'Best schools', 'Great for families']) {
      expect(schoolNameIssue('High school', name)).toBeNull();
      expect(schoolNamesToReview({ highSchool: name })).toEqual([name]);
    }
    expect(schoolNamesToReview({ highSchool: 'Anderson High School', description: 'best home' })).toEqual([]);
  });
});

describe('what the AI writer is given', () => {
  it('has no school answers and keeps the rest', () => {
    const answers = { bedrooms: '3', schoolDistrict: 'Austin ISD', elementarySchool: 'A', middleSchool: 'B', highSchool: 'C' };
    expect(withoutSchoolAnswers(answers)).toEqual({ bedrooms: '3' });
    expect(answers.highSchool).toBe('C');
  });
});
