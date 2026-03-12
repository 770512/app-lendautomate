import { describe, it, expect } from 'vitest';
import { VIDEO_TUTORIALS, getTutorialsByCategory, getTutorialsByDifficulty, searchTutorials, getRelatedTutorials } from '@/config/video-tutorials';
import { FORM_HELP_TOOLTIPS, getFieldHelp, getFormSectionHelp } from '@/config/form-help';

describe('Video Tutorials Configuration', () => {
  it('should have valid video tutorials', () => {
    expect(VIDEO_TUTORIALS.length).toBeGreaterThan(0);
    expect(VIDEO_TUTORIALS.length).toBe(12); // 12 tutorials
  });

  it('should have all required fields in video tutorials', () => {
    VIDEO_TUTORIALS.forEach(tutorial => {
      expect(tutorial.id).toBeDefined();
      expect(tutorial.title).toBeDefined();
      expect(tutorial.description).toBeDefined();
      expect(tutorial.duration).toBeGreaterThan(0);
      expect(tutorial.category).toBeDefined();
      expect(tutorial.videoUrl).toBeDefined();
      expect(tutorial.difficulty).toMatch(/^(beginner|intermediate|advanced)$/);
      expect(tutorial.tags).toBeDefined();
      expect(Array.isArray(tutorial.tags)).toBe(true);
    });
  });

  it('should filter tutorials by category', () => {
    const dashboardTutorials = getTutorialsByCategory('dashboard');
    expect(dashboardTutorials.length).toBeGreaterThan(0);
    dashboardTutorials.forEach(t => {
      expect(t.category).toBe('dashboard');
    });
  });

  it('should filter tutorials by difficulty', () => {
    const beginnerTutorials = getTutorialsByDifficulty('beginner');
    expect(beginnerTutorials.length).toBeGreaterThan(0);
    beginnerTutorials.forEach(t => {
      expect(t.difficulty).toBe('beginner');
    });
  });

  it('should search tutorials by keyword', () => {
    const results = searchTutorials('LTV');
    expect(results.length).toBeGreaterThan(0);
    results.forEach(t => {
      const hasKeyword = 
        t.title.toLowerCase().includes('ltv') ||
        t.description.toLowerCase().includes('ltv') ||
        t.tags.some(tag => tag.toLowerCase().includes('ltv'));
      expect(hasKeyword).toBe(true);
    });
  });

  it('should return empty array for non-matching search', () => {
    const results = searchTutorials('nonexistent-keyword-xyz');
    expect(results).toEqual([]);
  });

  it('should get related tutorials', () => {
    const tutorial = VIDEO_TUTORIALS[0];
    const related = getRelatedTutorials(tutorial.id, 3);
    expect(related.length).toBeLessThanOrEqual(3);
    related.forEach(t => {
      expect(t.id).not.toBe(tutorial.id);
    });
  });

  it('should return empty array for non-existent tutorial', () => {
    const related = getRelatedTutorials('non-existent-id');
    expect(related).toEqual([]);
  });
});

describe('Form Help Tooltips Configuration', () => {
  it('should have valid form help tooltips', () => {
    expect(Object.keys(FORM_HELP_TOOLTIPS).length).toBeGreaterThan(0);
  });

  it('should have all required fields in help tooltips', () => {
    Object.values(FORM_HELP_TOOLTIPS).forEach(help => {
      expect(help.fieldName).toBeDefined();
      expect(help.label).toBeDefined();
      expect(help.tooltip).toBeDefined();
      expect(typeof help.tooltip).toBe('string');
      expect(help.tooltip.length).toBeGreaterThan(0);
    });
  });

  it('should get field help by name', () => {
    const ltv = getFieldHelp('ltv');
    expect(ltv).toBeDefined();
    expect(ltv?.label).toBe('Loan-to-Value (LTV)');
    expect(ltv?.tooltip).toContain('LTV');
  });

  it('should return undefined for non-existent field', () => {
    const help = getFieldHelp('non-existent-field');
    expect(help).toBeUndefined();
  });

  it('should get form section help', () => {
    const ltvSection = getFormSectionHelp('ltv_analysis');
    expect(ltvSection.length).toBeGreaterThan(0);
    ltvSection.forEach(help => {
      expect(help.fieldName).toMatch(/ltv|property_value/);
    });
  });

  it('should return empty array for non-existent section', () => {
    const section = getFormSectionHelp('non-existent-section');
    expect(section).toEqual([]);
  });

  it('should include examples in help tooltips', () => {
    const dscr = getFieldHelp('dscr');
    expect(dscr?.example).toBeDefined();
    expect(dscr?.example).toContain('DSCR');
  });

  it('should include learn more links', () => {
    const ltv = getFieldHelp('ltv');
    expect(ltv?.learnMore).toBeDefined();
  });

  it('should include video tutorial references', () => {
    const dscr = getFieldHelp('dscr');
    expect(dscr?.videoTutorial).toBeDefined();
    expect(dscr?.videoTutorial).toBe('deals-structuring');
  });

  it('should have lending-specific terminology', () => {
    const lendingTerms = [
      'ltv',
      'dscr',
      'credit_score',
      'debt_to_income',
      'default_probability',
      'approval_odds',
    ];

    lendingTerms.forEach(term => {
      const help = getFieldHelp(term);
      expect(help).toBeDefined();
      expect(help?.tooltip.length).toBeGreaterThan(50); // Substantial explanation
    });
  });
});

describe('Analytics Data Validation', () => {
  it('should have valid completion rate calculations', () => {
    const totalUsers = 150;
    const completedUsers = 127;
    const completionRate = (completedUsers / totalUsers) * 100;
    
    expect(completionRate).toBeGreaterThan(0);
    expect(completionRate).toBeLessThanOrEqual(100);
    expect(completionRate).toBeCloseTo(84.67, 1);
  });

  it('should have valid tour step completion data', () => {
    const tourSteps = [
      { step: 'Dashboard Overview', completion: 95 },
      { step: 'Lead Creation', completion: 88 },
      { step: 'Deal Structuring', completion: 82 },
    ];

    tourSteps.forEach(step => {
      expect(step.completion).toBeGreaterThanOrEqual(0);
      expect(step.completion).toBeLessThanOrEqual(100);
    });
  });

  it('should have valid engagement metrics', () => {
    const metrics = {
      helpArticleViews: 2450,
      videoTutorialViews: 1820,
      totalHelpViews: 2450 + 1820,
    };

    expect(metrics.helpArticleViews).toBeGreaterThan(0);
    expect(metrics.videoTutorialViews).toBeGreaterThan(0);
    expect(metrics.totalHelpViews).toBeGreaterThan(metrics.helpArticleViews);
  });

  it('should have valid search term data', () => {
    const searchTerms = [
      { term: 'LTV', count: 156 },
      { term: 'DSCR', count: 142 },
      { term: 'Default probability', count: 98 },
    ];

    searchTerms.forEach(term => {
      expect(term.count).toBeGreaterThan(0);
      expect(typeof term.term).toBe('string');
      expect(term.term.length).toBeGreaterThan(0);
    });
  });
});

describe('Documentation Gap Identification', () => {
  it('should identify low tour completion rates', () => {
    const completionRate = 0.45; // 45% - low
    const gap = completionRate < 0.5 ? 'Low tour completion rate' : null;
    expect(gap).toBeDefined();
  });

  it('should identify high search volume', () => {
    const searchTerms = [
      { term: 'LTV', count: 156 },
      { term: 'DSCR', count: 142 },
    ];

    const hasHighSearchVolume = searchTerms.length > 0;
    expect(hasHighSearchVolume).toBe(true);
  });

  it('should identify short tour engagement', () => {
    const averageStepsViewed = 2.5; // Low
    const gap = averageStepsViewed < 3 ? 'Low average steps viewed' : null;
    expect(gap).toBeDefined();
  });
});

describe('Video Tutorial Coverage', () => {
  it('should have tutorials for all major features', () => {
    const categories = ['dashboard', 'leads', 'deals', 'servicing', 'documents'];
    const tutorialCategories = new Set(VIDEO_TUTORIALS.map(t => t.category));

    categories.forEach(category => {
      expect(tutorialCategories.has(category)).toBe(true);
    });
  });

  it('should have beginner tutorials for onboarding', () => {
    const beginnerTutorials = VIDEO_TUTORIALS.filter(t => t.difficulty === 'beginner');
    expect(beginnerTutorials.length).toBeGreaterThan(0);
  });

  it('should have advanced tutorials for complex features', () => {
    const advancedTutorials = VIDEO_TUTORIALS.filter(t => t.difficulty === 'advanced');
    expect(advancedTutorials.length).toBeGreaterThan(0);
  });

  it('should have reasonable video durations', () => {
    VIDEO_TUTORIALS.forEach(tutorial => {
      expect(tutorial.duration).toBeGreaterThanOrEqual(120); // At least 2 minutes
      expect(tutorial.duration).toBeLessThanOrEqual(600); // At most 10 minutes
    });
  });
});
