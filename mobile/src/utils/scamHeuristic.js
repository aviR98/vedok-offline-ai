const RULES = [
  {
    id: 'otp_pin',
    weight: 35,
    pattern: /\b(otp|one[- ]time password|cvv|pin code|mpin|upi pin|bank password)\b/i,
    reason: 'Asks for an OTP, PIN, or banking password. Real banks never ask for these.',
  },
  {
    id: 'kyc_suspend',
    weight: 30,
    pattern: /\b(kyc|account (?:blocked|suspended|frozen)|sim block|deactivat(?:e|ed))\b/i,
    reason: 'Threatens to block your bank account, KYC, or SIM card.',
  },
  {
    id: 'urgency',
    weight: 20,
    pattern: /\b(urgent|immediately|within \d+ (?:min|hour)|act now|last warning|today only)\b/i,
    reason: 'Uses urgency or fear to rush you into acting without thinking.',
  },
  {
    id: 'prize_lottery',
    weight: 30,
    pattern: /\b(won|winner|lottery|jackpot|lucky draw|free gift|claim (?:now|your prize))\b/i,
    reason: 'Promises unexpected prize money, lottery wins, or free rewards.',
  },
  {
    id: 'money_request',
    weight: 25,
    pattern: /\b(send money|transfer|processing fee|deposit|pay now|upi|wire)\b/i,
    reason: 'Asks you to send money or pay a fee.',
  },
  {
    id: 'suspicious_link',
    weight: 25,
    pattern: /(bit\.ly|tinyurl\.com|t\.co|rb\.gy|http:\/\/|apk|verify[-_.]?link)/i,
    reason: 'Contains a shortened, unencrypted HTTP, or suspicious download link.',
  },
  {
    id: 'impersonation',
    weight: 15,
    pattern: /\b(customs|police|tax department|refund|courier|parcel held|digital arrest)\b/i,
    reason: 'Mentions authority/courier threats or surprise refunds commonly used in scams.',
  },
];

export function analyzeScamHeuristic(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { level: 'none', score: 0, label: 'Paste a message to check', reasons: [] };
  }

  let score = 0;
  const reasons = [];
  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      score += rule.weight;
      reasons.push(rule.reason);
    }
  }
  const capped = Math.min(100, score);

  if (capped >= 50) {
    return {
      level: 'high',
      score: capped,
      label: 'Likely Scam — Do Not Reply or Click',
      reasons,
    };
  }
  if (capped >= 20) {
    return {
      level: 'caution',
      score: capped,
      label: 'Caution — Verify Before Acting',
      reasons,
    };
  }
  return {
    level: 'low',
    score: capped,
    label: 'No obvious scam patterns found',
    reasons: [
      'Always verify unexpected money, link, or OTP requests by calling the official number directly.',
    ],
  };
}
