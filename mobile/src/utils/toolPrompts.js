import { formatINR } from './fieldMath';

export const MEDICAL_DISCLAIMER =
  'Not medical advice. Always confirm doses and timing with your doctor or pharmacist.';

export function buildFarmerGuidanceTask({
  cropLabel,
  stageLabel,
  areaValue,
  areaUnit,
  ureaKg,
  dapKg,
  sprayDose,
  fieldNote = '',
}) {
  const note = String(fieldNote || '').trim();
  return {
    taskId: 'farmer-guidance',
    systemPrompt:
      'Give short, practical offline farming steps for smallholder farmers. Use exact numbers provided. Do not invent chemical brand doses.',
    userPrompt: [
      `Crop: ${cropLabel} (${stageLabel}). Area: ${areaValue} ${areaUnit}.`,
      `Calculated inputs: Urea ${ureaKg} kg, DAP ${dapKg} kg, Spray water ${sprayDose.totalWaterLitres} L, Chemical ${sprayDose.totalChemicalMl} mL (${sprayDose.totalTanks} tanks, ${sprayDose.chemicalPerTankMl} mL/tank).`,
      note ? `Field/scan note: ${note}` : '',
      'Provide 3 concise bullet steps for today plus 1 safety reminder.',
    ]
      .filter(Boolean)
      .join('\n'),
    maxTokens: 240,
    temperature: 0.25,
    fallbackFn: () =>
      [
        `• Crop plan (${cropLabel}, ${areaValue} ${areaUnit}): keep urea at ${ureaKg} kg and DAP at ${dapKg} kg.`,
        `• Spray mix: ${sprayDose.totalChemicalMl} mL in ${sprayDose.totalWaterLitres} L water (${sprayDose.totalTanks} tanks, ${sprayDose.chemicalPerTankMl} mL per tank).`,
        note
          ? `• Note captured: "${note.slice(0, 120)}" — inspect leaf underside and spot-check before spraying.`
          : '• Spray early morning or late afternoon when wind is calm; avoid spraying right before rain.',
        '• Safety: wear gloves and mask, keep away from children, and follow the bottle label.',
      ].join('\n'),
  };
}

export function buildShopkeeperTask({
  mode = 'summary',
  ledgerSummary,
  inventory = [],
  udharAccounts = [],
  noteText = '',
}) {
  const lowStock = inventory.filter((item) => item.stock <= 4);
  const dueAccounts = udharAccounts
    .map((acc) => ({
      customer: acc.customer,
      balance: ledgerSummary.customerBalances[acc.customer] ?? acc.initialAmount,
      ageLabel: acc.ageLabel,
    }))
    .filter((acc) => acc.balance > 0);
  const note = String(noteText || '').trim();

  if (mode === 'restock') {
    return {
      taskId: 'shopkeeper-restock',
      systemPrompt:
        'Write a crisp shopkeeper restock checklist from the low-stock numbers provided. Never invent prices or items.',
      userPrompt: [
        lowStock.length
          ? `Low stock items:\n${lowStock.map((i) => `- ${i.name}: ${i.stock} left`).join('\n')}`
          : 'All tracked items currently have healthy stock (>4 units).',
        note ? `Bill/voice note: ${note}` : '',
        'List priority reorders and one short tip.',
      ]
        .filter(Boolean)
        .join('\n'),
      maxTokens: 200,
      temperature: 0.2,
      fallbackFn: () => {
        if (lowStock.length === 0) {
          return 'All tracked inventory items have more than 4 units in stock. Review fast-moving staples before tomorrow morning.';
        }
        return [
          'Restock checklist:',
          ...lowStock.map((i) => `• ${i.name} — ${i.stock} ${i.unitLabel} left (order soon)`),
          note ? `• Draft note: ${note.slice(0, 120)}` : null,
        ]
          .filter(Boolean)
          .join('\n');
      },
    };
  }

  if (mode === 'reminder') {
    const primary = dueAccounts[0];
    return {
      taskId: 'shopkeeper-reminder',
      systemPrompt:
        'Draft a polite, respectful SMS/WhatsApp payment reminder using only the exact amount given.',
      userPrompt: [
        primary
          ? `Customer: ${primary.customer}, Due: ${formatINR(primary.balance)}, Age: ${primary.ageLabel}.`
          : 'No pending udhar balance today.',
        note ? `Extra note: ${note}` : '',
        'Return one short polite message draft under 45 words.',
      ]
        .filter(Boolean)
        .join('\n'),
      maxTokens: 140,
      temperature: 0.25,
      fallbackFn: () =>
        primary
          ? `Namaste ${primary.customer}, a gentle reminder that ${formatINR(primary.balance)} is pending at our shop (${primary.ageLabel}). Please settle whenever convenient. Thank you!`
          : 'All credit ledger accounts are settled today. No reminders needed.',
    };
  }

  return {
    taskId: 'shopkeeper-summary',
    systemPrompt:
      'Summarize today’s shop sheet in 3 short lines using the exact INR figures provided. Never recalculate or alter numbers.',
    userPrompt: [
      `Sales: ${formatINR(ledgerSummary.totalSales)}, Cost: ${formatINR(ledgerSummary.totalExpenses)}, Net profit: ${formatINR(ledgerSummary.netProfit)}, Udhar due: ${formatINR(ledgerSummary.netUdharBalance)}.`,
      `Low stock count: ${lowStock.length}. Pending credit customers: ${dueAccounts.length}.`,
      note ? `Captured voice/bill note: ${note}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    maxTokens: 200,
    temperature: 0.2,
    fallbackFn: () =>
      [
        `• Sales ${formatINR(ledgerSummary.totalSales)} | Cost ${formatINR(ledgerSummary.totalExpenses)} | Net ${formatINR(ledgerSummary.netProfit)}.`,
        `• Udhar pending: ${formatINR(ledgerSummary.netUdharBalance)} across ${dueAccounts.length} customer(s).`,
        lowStock.length
          ? `• Restock watch: ${lowStock.map((i) => i.name).join(', ')}.`
          : '• Stock status: all items above low threshold.',
        note ? `• Note to review: "${note.slice(0, 120)}"` : null,
      ]
        .filter(Boolean)
        .join('\n'),
  };
}

export function buildMedicineExplainTask({ medicineName, purpose, scannedText = '' }) {
  const cleanScan = String(scannedText || '').trim();
  return {
    taskId: 'elder-medicine-explain',
    systemPrompt:
      'Explain a medicine label in very simple, large-print friendly sentences for an older adult. Do not prescribe or change doses. End by reminding them to confirm with a doctor or pharmacist.',
    userPrompt: [
      `Medicine: ${medicineName}.`,
      purpose ? `Saved note: ${purpose}` : '',
      cleanScan ? `Scanned label/prescription text: ${cleanScan}` : '',
      'Give 3 short, easy-to-read bullet points in plain words.',
    ]
      .filter(Boolean)
      .join('\n'),
    maxTokens: 220,
    temperature: 0.2,
    fallbackFn: () =>
      [
        `• ${medicineName}: ${purpose || 'Follow the timing written on your doctor’s prescription.'}`,
        cleanScan
          ? `• From your scan: "${cleanScan.slice(0, 160)}"`
          : '• Tip: Tap the camera button at the top to scan a medicine strip or prescription.',
        '• Take with water as directed, and keep tablets in a cool dry place.',
        `• ${MEDICAL_DISCLAIMER}`,
      ].join('\n'),
  };
}

export function buildAttendanceTask({ mode = 'summary', sheetName, dateLabel, rows = [], stats }) {
  const absent = rows.filter((r) => r.status === 'A');
  const late = rows.filter((r) => r.status === 'L');
  const absentNames = absent.map((r) => r.name);
  const lateNames = late.map((r) => r.name);

  if (mode === 'parent') {
    const namesText = absentNames.length ? absentNames.join(', ') : 'the student';
    return {
      taskId: 'attendance-parent-note',
      systemPrompt:
        'Draft a polite, short school parent follow-up message about today’s absence. Stay calm and supportive.',
      userPrompt: `Sheet: ${sheetName}, Date: ${dateLabel}. Absent: ${namesText}. Draft one brief message (max 50 words).`,
      maxTokens: 160,
      temperature: 0.25,
      fallbackFn: () =>
        absentNames.length
          ? `Dear Parent/Guardian, ${namesText} was marked absent on ${dateLabel} (${sheetName}). Please share a brief note or let us know if everything is alright. Thank you.`
          : `All students are present on ${dateLabel} (${sheetName}). No follow-up note needed today.`,
    };
  }

  if (mode === 'quiz') {
    return {
      taskId: 'attendance-quick-quiz',
      systemPrompt:
        'Write 3 quick 1-line classroom recap quiz questions for students returning from an absent day. No answer key needed.',
      userPrompt: `Class sheet: ${sheetName}. Date: ${dateLabel}. Absent count: ${stats.absentCount}, Present: ${stats.presentCount}. Create 3 short warm-up questions.`,
      maxTokens: 180,
      temperature: 0.35,
      fallbackFn: () =>
        [
          `Quick catch-up quiz (${sheetName}, ${dateLabel}):`,
          '1. Name one key takeaway from the previous lesson.',
          '2. Solve one practice example from your notebook and check the steps.',
          '3. Write one question you want clarified in tomorrow’s class.',
        ].join('\n'),
    };
  }

  return {
    taskId: 'attendance-summary',
    systemPrompt:
      'Write a concise attendance summary using only the exact counts and names given. Do not invent names.',
    userPrompt: [
      `Sheet: ${sheetName}, Date: ${dateLabel}.`,
      `Present: ${stats.presentCount}, Absent: ${stats.absentCount}, Late: ${stats.lateCount}, Rate: ${stats.attendancePercent}%.`,
      absentNames.length ? `Absent names: ${absentNames.join(', ')}.` : 'No absentees.',
      lateNames.length ? `Late names: ${lateNames.join(', ')}.` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    maxTokens: 180,
    temperature: 0.2,
    fallbackFn: () =>
      [
        `${sheetName} · ${dateLabel}`,
        `• Attendance: ${stats.attendancePercent}% (${stats.presentCount} present, ${stats.absentCount} absent, ${stats.lateCount} late).`,
        absentNames.length
          ? `• Absent: ${absentNames.join(', ')}.`
          : '• Absent: None — full class present.',
        lateNames.length ? `• Late: ${lateNames.join(', ')}.` : null,
      ]
        .filter(Boolean)
        .join('\n'),
  };
}

export function buildScamCheckTask({ messageText, analysis }) {
  return {
    taskId: 'scam-check',
    systemPrompt:
      'Check the message for scam signs in plain language. Never tell the user to click links or share OTPs. Format: (1) Verdict, (2) Why, (3) Next step.',
    userPrompt: [
      `Offline heuristic: ${analysis.label} (${analysis.score}/100).`,
      `Message: ${String(messageText || '').trim()}`,
    ].join('\n'),
    maxTokens: 200,
    temperature: 0.15,
    fallbackFn: () =>
      [
        `Verdict: ${analysis.label} (${analysis.score}/100 risk score).`,
        ...analysis.reasons.map((r) => `• ${r}`),
        'Next step: Do not click unknown links, pay fees, or share OTP/PIN codes. Verify using official bank or helpline numbers.',
      ].join('\n'),
  };
}

export function buildExamStudyPlanTask({ subjectName, maxMarks, readiness, units = [] }) {
  const pending = units.filter((u) => !u.completed);
  return {
    taskId: 'exam-study-plan',
    systemPrompt:
      'Create a concise, realistic offline revision plan focusing on pending units and mark weight. Use 3 short bullets.',
    userPrompt: [
      `Subject: ${subjectName} (${maxMarks} marks). Readiness: ${readiness.percentage}%.`,
      pending.length
        ? `Pending units: ${pending.map((u) => `${u.title} (${u.marks}m)`).join(', ')}.`
        : 'All units revised.',
    ].join('\n'),
    maxTokens: 220,
    temperature: 0.25,
    fallbackFn: () =>
      pending.length
        ? [
            `${subjectName} revision plan (${readiness.percentage}% ready):`,
            ...pending
              .slice(0, 3)
              .map(
                (u, i) => `• Step ${i + 1}: Review ${u.title} (${u.marks} marks) and try 5 MCQs.`,
              ),
          ].join('\n')
        : `All ${readiness.totalUnits} units in ${subjectName} are marked revised. Run one timed Mock Test to lock in confidence.`,
  };
}

export function buildFlashcardHintTask({ card }) {
  return {
    taskId: 'flashcard-hint',
    systemPrompt:
      'Give one brief memory cue or plain-language explanation for this flashcard in 2 sentences.',
    userPrompt: `Tag: ${card?.tag || 'Study'}. Question: ${card?.question || ''}. Answer: ${card?.answer || ''}.`,
    maxTokens: 140,
    temperature: 0.3,
    fallbackFn: () =>
      `Recall cue (${card?.tag || 'Card'}): Focus on the key term in "${card?.question || ''}" and connect it back to "${String(card?.answer || '').slice(0, 120)}".`,
  };
}

export function buildSyllabusPlanTask({ examLabel, daysLeft, completion, topics = [] }) {
  const pending = topics.filter((t) => !t.completed);
  return {
    taskId: 'syllabus-revision-plan',
    systemPrompt:
      'Suggest a crisp 3-bullet revision order from the pending exam topics provided. Keep it concise.',
    userPrompt: [
      `Exam: ${examLabel}, Days left: ${daysLeft}, Completed: ${completion.completed}/${completion.total}.`,
      pending.length
        ? `Pending: ${pending
            .slice(0, 6)
            .map((t) => t.title)
            .join('; ')}.`
        : 'All listed topics completed.',
    ].join('\n'),
    maxTokens: 200,
    temperature: 0.25,
    fallbackFn: () =>
      pending.length
        ? [
            `${examLabel} priority order (${daysLeft} days left):`,
            ...pending.slice(0, 3).map((t, i) => `• Priority ${i + 1}: ${t.title} (${t.subject}).`),
          ].join('\n')
        : `All ${completion.total} tracked topics for ${examLabel} are complete. Focus on timed mock tests and weak areas.`,
  };
}
