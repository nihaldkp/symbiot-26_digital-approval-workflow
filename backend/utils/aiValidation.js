/**
 * Rule-based AI Validation for document submissions.
 * No external API required — purely pattern matching.
 */

const RULES = {
  Event: {
    budget: {
      pattern: /budget|cost|expense|rs\.?|rupees|₹|\$|amount|fund/i,
      message: 'Event documents must mention budget or cost information.'
    },
    date: {
      pattern: /date|day|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[\/\-]\d{1,2}/i,
      message: 'Event documents must mention the event date.'
    },
    venue: {
      pattern: /venue|location|place|hall|ground|room|auditorium|lab|campus|online/i,
      message: 'Event documents must mention the venue or location.'
    }
  },
  Leave: {
    reason: {
      pattern: /reason|because|due to|illness|sick|personal|family|medical|health|emergency|urgent/i,
      message: 'Leave documents must include a reason for the leave.'
    },
    duration: {
      pattern: /day|days|week|hour|hours|from|to|until|date|period|\d+/i,
      message: 'Leave documents must specify the duration or dates of leave.'
    }
  },
  Project: {
    objective: {
      pattern: /objective|goal|aim|purpose|target|scope|problem|solution|implement|develop|build|create/i,
      message: 'Project documents must state the objective or goal of the project.'
    }
  }
};

/**
 * Validates a document before submission.
 * @param {string} title - 'Event' | 'Leave' | 'Project' | 'Other'
 * @param {string} description - The document description text
 * @param {string} customTitle - Custom title if title === 'Other'
 * @returns {{ valid: boolean, issues: string[] }}
 */
function validateDocument(title, description, customTitle = '') {
  const issues = [];

  // Basic checks
  if (!title || title.trim() === '') {
    issues.push('Document title is required.');
  }
  if (!description || description.trim().length < 20) {
    issues.push('Description must be at least 20 characters long.');
  }
  if (title === 'Other' && (!customTitle || customTitle.trim() === '')) {
    issues.push('Custom title is required when "Other" is selected.');
  }

  if (issues.length > 0) return { valid: false, issues };

  // Check against type-specific rules
  const rule = RULES[title];
  if (!rule) return { valid: true, issues: [] }; // 'Other' type — no specific rules

  for (const [field, { pattern, message }] of Object.entries(rule)) {
    if (!pattern.test(description)) {
      issues.push(message);
    }
  }

  return { valid: issues.length === 0, issues };
}

module.exports = { validateDocument };
