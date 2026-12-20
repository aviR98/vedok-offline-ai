const UNIT_TO_ACRES = Object.freeze({
  acre: 1,
  acres: 1,
  hectare: 2.471053814671653,
  hectares: 2.471053814671653,
  ha: 2.471053814671653,
  bigha: 0.6198347107438017,
  gunta: 0.025,
  guntas: 0.025,
  sqft: 1 / 43560,
  sqm: 1 / 4046.8564224,
});

export const CROP_INPUT_RATES = Object.freeze({
  wheat: Object.freeze({
    id: 'wheat',
    label: 'Wheat',
    stageLabel: 'Rabi Wheat · Vegetative stage',
    ureaKgPerAcre: 45,
    dapKgPerAcre: 25,
    waterLitresPerAcre: 400,
  }),
  rice: Object.freeze({
    id: 'rice',
    label: 'Rice',
    stageLabel: 'Paddy Rice · Tillering stage',
    ureaKgPerAcre: 50,
    dapKgPerAcre: 22,
    waterLitresPerAcre: 450,
  }),
  cotton: Object.freeze({
    id: 'cotton',
    label: 'Cotton',
    stageLabel: 'Kharif Cotton · Boll stage',
    ureaKgPerAcre: 40,
    dapKgPerAcre: 20,
    waterLitresPerAcre: 350,
  }),
  tomato: Object.freeze({
    id: 'tomato',
    label: 'Tomato',
    stageLabel: 'Tomato · Flowering stage',
    ureaKgPerAcre: 35,
    dapKgPerAcre: 30,
    waterLitresPerAcre: 300,
  }),
});

function round2(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round1(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

function toFiniteNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toNonNegativeNumber(value, fallback = 0) {
  const num = toFiniteNumber(value, fallback);
  return num > 0 ? num : 0;
}

/**
 * Formats a numeric value using Indian-style grouping with rupee prefix.
 * Avoids Intl runtime discrepancies across Hermes/Node test environments.
 */
export function formatINR(amount) {
  const safe = round2(toFiniteNumber(amount, 0));
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  const fixed = hasDecimals ? abs.toFixed(2) : String(Math.round(abs));
  const [intPart, decPart] = fixed.split('.');

  let formattedInt = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedInt = `${groupedRest},${lastThree}`;
  }

  const sign = negative ? '-' : '';
  return decPart ? `${sign}₹${formattedInt}.${decPart}` : `${sign}₹${formattedInt}`;
}

/**
 * Pure JS arithmetic for Shopkeeper daily ledger.
 * Never uses AI; returns exact totals for sales, expenses, net profit, and udhar balances.
 */
export function computeDailyLedger(entries = []) {
  const list = Array.isArray(entries) ? entries : [];
  let totalSales = 0;
  let totalExpenses = 0;
  let totalUdharAdded = 0;
  let totalUdharCollected = 0;
  let entryCount = 0;

  const customerMap = new Map();

  const ensureCustomer = (rawName) => {
    const name = String(rawName || '').trim() || 'Walk-in';
    if (!customerMap.has(name)) {
      customerMap.set(name, { name, added: 0, collected: 0, balance: 0 });
    }
    return customerMap.get(name);
  };

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const rawType = String(entry.type || entry.kind || '')
      .trim()
      .toLowerCase();
    const qty = toNonNegativeNumber(entry.quantity ?? entry.qty, 1) || 1;
    const explicitAmount =
      entry.amount !== undefined
        ? toNonNegativeNumber(entry.amount, 0)
        : entry.total !== undefined
          ? toNonNegativeNumber(entry.total, 0)
          : toNonNegativeNumber(entry.unitPrice ?? entry.price, 0) * qty;

    if (rawType === 'sale' || rawType === 'income') {
      totalSales += explicitAmount;
      const costAmount =
        entry.cost !== undefined
          ? toNonNegativeNumber(entry.cost, 0)
          : entry.unitCost !== undefined
            ? toNonNegativeNumber(entry.unitCost, 0) * qty
            : 0;
      if (costAmount > 0) {
        totalExpenses += costAmount;
      }
      entryCount += 1;
    } else if (rawType === 'expense' || rawType === 'cost' || rawType === 'purchase') {
      totalExpenses += explicitAmount;
      entryCount += 1;
    } else if (rawType === 'udhar_add' || rawType === 'udhar' || rawType === 'credit') {
      totalUdharAdded += explicitAmount;
      const record = ensureCustomer(entry.customer ?? entry.customerName ?? entry.name);
      record.added = round2(record.added + explicitAmount);
      record.balance = round2(record.added - record.collected);
      entryCount += 1;
    } else if (
      rawType === 'udhar_collect' ||
      rawType === 'udhar_paid' ||
      rawType === 'collection' ||
      rawType === 'payment'
    ) {
      totalUdharCollected += explicitAmount;
      const record = ensureCustomer(entry.customer ?? entry.customerName ?? entry.name);
      record.collected = round2(record.collected + explicitAmount);
      record.balance = round2(record.added - record.collected);
      entryCount += 1;
    }
  }

  const roundedSales = round2(totalSales);
  const roundedExpenses = round2(totalExpenses);
  const netProfit = round2(roundedSales - roundedExpenses);
  const roundedUdharAdded = round2(totalUdharAdded);
  const roundedUdharCollected = round2(totalUdharCollected);
  const netUdharBalance = round2(roundedUdharAdded - roundedUdharCollected);

  const customerBalances = {};
  const customers = [];
  for (const record of customerMap.values()) {
    customerBalances[record.name] = record.balance;
    customers.push({ ...record });
  }

  return {
    totalSales: roundedSales,
    totalExpenses: roundedExpenses,
    netProfit,
    totalUdharAdded: roundedUdharAdded,
    totalUdharCollected: roundedUdharCollected,
    netUdharBalance,
    customerBalances,
    customers,
    entryCount,
  };
}

/**
 * Pure JS arithmetic for Farmer spray dose calculation.
 */
export function computeSprayDose({
  areaValue = 0,
  areaUnit = 'acre',
  dosePerLitreMl = 0,
  waterPerLitreOrAcre,
  waterPerAcreLitres = 200,
  tankCapacityLitres = 16,
} = {}) {
  const safeArea = toNonNegativeNumber(areaValue, 0);
  const normalizedUnit = String(areaUnit || 'acre')
    .trim()
    .toLowerCase();
  const unitFactor = UNIT_TO_ACRES[normalizedUnit] ?? 1;
  const areaInAcres = safeArea * unitFactor;

  const resolvedWaterPerAcre =
    waterPerLitreOrAcre !== undefined
      ? toNonNegativeNumber(waterPerLitreOrAcre, 200)
      : toNonNegativeNumber(waterPerAcreLitres, 200);
  const safeDosePerLitre = toNonNegativeNumber(dosePerLitreMl, 0);
  const safeTankCapacity = toNonNegativeNumber(tankCapacityLitres, 0);

  if (areaInAcres <= 0 || resolvedWaterPerAcre <= 0) {
    return {
      areaInAcres: 0,
      totalWaterLitres: 0,
      totalChemicalMl: 0,
      totalTanks: 0,
      exactTanks: 0,
      chemicalPerTankMl: 0,
      lastTankWaterLitres: 0,
      lastTankChemicalMl: 0,
    };
  }

  const totalWaterLitres = round2(areaInAcres * resolvedWaterPerAcre);
  const totalChemicalMl = round2(totalWaterLitres * safeDosePerLitre);

  if (safeTankCapacity <= 0) {
    return {
      areaInAcres: round2(areaInAcres),
      totalWaterLitres,
      totalChemicalMl,
      totalTanks: 0,
      exactTanks: 0,
      chemicalPerTankMl: 0,
      lastTankWaterLitres: 0,
      lastTankChemicalMl: 0,
    };
  }

  const exactTanksRaw = totalWaterLitres / safeTankCapacity;
  const totalTanks = Math.ceil(exactTanksRaw);
  const exactTanks = round2(exactTanksRaw);
  const chemicalPerTankMl = round2(safeTankCapacity * safeDosePerLitre);

  const remainder = round2(totalWaterLitres % safeTankCapacity);
  const lastTankWaterLitres = remainder > 0 ? remainder : round2(safeTankCapacity);
  const lastTankChemicalMl = round2(lastTankWaterLitres * safeDosePerLitre);

  return {
    areaInAcres: round2(areaInAcres),
    totalWaterLitres,
    totalChemicalMl,
    totalTanks,
    exactTanks,
    chemicalPerTankMl,
    lastTankWaterLitres,
    lastTankChemicalMl,
  };
}

/**
 * Pure JS crop fertilizer & spray volume estimates by acreage.
 */
export function computeCropInputs(areaValue = 1, cropId = 'wheat', areaUnit = 'acre') {
  const crop = CROP_INPUT_RATES[cropId] || CROP_INPUT_RATES.wheat;
  const safeArea = toNonNegativeNumber(areaValue, 0);
  const unitFactor =
    UNIT_TO_ACRES[
      String(areaUnit || 'acre')
        .trim()
        .toLowerCase()
    ] ?? 1;
  const acres = safeArea * unitFactor;
  return {
    cropId: crop.id,
    cropLabel: crop.label,
    stageLabel: crop.stageLabel,
    acres: round2(acres),
    ureaKg: Math.round(acres * crop.ureaKgPerAcre),
    dapKg: Math.round(acres * crop.dapKgPerAcre),
    waterLitres: Math.round(acres * crop.waterLitresPerAcre),
    waterPerAcreLitres: crop.waterLitresPerAcre,
  };
}

export function normalizeAttendanceStatus(rawStatus) {
  if (rawStatus === true) return 'P';
  if (rawStatus === false) return 'A';
  const cleaned = String(rawStatus ?? '')
    .trim()
    .toUpperCase();
  if (cleaned === 'P' || cleaned === 'PRESENT' || cleaned === 'YES' || cleaned === '1') {
    return 'P';
  }
  if (cleaned === 'A' || cleaned === 'ABSENT' || cleaned === 'NO' || cleaned === '0') {
    return 'A';
  }
  if (cleaned === 'L' || cleaned === 'LATE' || cleaned === 'T' || cleaned === 'TARDY') {
    return 'L';
  }
  return 'U';
}

/**
 * Pure JS arithmetic for Attendance stats.
 * Supports flat single-day rows ({ id, rollNo, name, status }) and multi-mark histories.
 */
export function computeAttendanceStats(records = [], options = {}) {
  const list = Array.isArray(records) ? records : [];
  const countLateAsPresent = options?.countLateAsPresent !== false;

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let unmarkedCount = 0;

  const studentMap = new Map();

  const applyMark = (studentKey, meta, status) => {
    if (!studentMap.has(studentKey)) {
      studentMap.set(studentKey, {
        key: studentKey,
        id: meta.id ?? null,
        rollNo: meta.rollNo ?? '',
        name: meta.name ?? 'Student',
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        unmarkedCount: 0,
        totalMarked: 0,
        attendancePercent: 0,
        lastStatus: status,
      });
    }
    const summary = studentMap.get(studentKey);
    summary.lastStatus = status;
    if (status === 'P') {
      presentCount += 1;
      summary.presentCount += 1;
      summary.totalMarked += 1;
    } else if (status === 'A') {
      absentCount += 1;
      summary.absentCount += 1;
      summary.totalMarked += 1;
    } else if (status === 'L') {
      lateCount += 1;
      summary.lateCount += 1;
      summary.totalMarked += 1;
    } else {
      unmarkedCount += 1;
      summary.unmarkedCount += 1;
    }
  };

  list.forEach((rec, index) => {
    if (!rec || typeof rec !== 'object') return;
    const keySource = rec.id ?? rec.rollNo ?? rec.name ?? `row-${index}`;
    const studentKey = String(keySource).trim() || `row-${index}`;
    const meta = {
      id: rec.id ?? studentKey,
      rollNo: rec.rollNo !== undefined ? String(rec.rollNo) : '',
      name: rec.name ? String(rec.name) : `Student ${index + 1}`,
    };

    if (Array.isArray(rec.statuses) && rec.statuses.length > 0) {
      rec.statuses.forEach((st) => applyMark(studentKey, meta, normalizeAttendanceStatus(st)));
      return;
    }
    if (rec.days && typeof rec.days === 'object' && !Array.isArray(rec.days)) {
      const dayValues = Object.values(rec.days);
      if (dayValues.length > 0) {
        dayValues.forEach((st) => applyMark(studentKey, meta, normalizeAttendanceStatus(st)));
        return;
      }
    }

    applyMark(studentKey, meta, normalizeAttendanceStatus(rec.status));
  });

  const perStudent = [];
  for (const summary of studentMap.values()) {
    const attended = summary.presentCount + (countLateAsPresent ? summary.lateCount : 0);
    summary.attendancePercent =
      summary.totalMarked > 0 ? round1((attended / summary.totalMarked) * 100) : 0;
    perStudent.push(summary);
  }

  const totalMarked = presentCount + absentCount + lateCount;
  const totalAttended = presentCount + (countLateAsPresent ? lateCount : 0);
  const attendancePercent = totalMarked > 0 ? round1((totalAttended / totalMarked) * 100) : 0;
  const strictPresentPercent = totalMarked > 0 ? round1((presentCount / totalMarked) * 100) : 0;

  return {
    totalStudents: studentMap.size,
    totalMarks: totalMarked,
    presentCount,
    absentCount,
    lateCount,
    unmarkedCount,
    attendancePercent,
    strictPresentPercent,
    perStudent,
  };
}

/**
 * Pure JS arithmetic for Elder Medicine daily adherence schedule.
 */
export function computeMedicineScheduleStats(meds = []) {
  const list = Array.isArray(meds) ? meds : [];
  let dailyDoses = 0;
  let takenCount = 0;

  for (const med of list) {
    if (!med || typeof med !== 'object') continue;
    if (Array.isArray(med.slots) && med.slots.length > 0) {
      const slotTotal = med.slots.length;
      const slotTaken = med.slots.filter((slot) => Boolean(slot?.taken)).length;
      dailyDoses += slotTotal;
      takenCount += slotTaken;
      continue;
    }

    const rawDaily = toFiniteNumber(med.dosesPerDay, 1);
    const medDaily = rawDaily > 0 ? Math.floor(rawDaily) : 1;
    let medTaken = 0;
    if (med.takenDoses !== undefined || med.takenCount !== undefined) {
      const rawTaken = toFiniteNumber(med.takenDoses ?? med.takenCount, 0);
      medTaken = Math.min(medDaily, Math.max(0, Math.floor(rawTaken)));
    } else if (med.taken === true) {
      medTaken = medDaily;
    }

    dailyDoses += medDaily;
    takenCount += medTaken;
  }

  const remainingCount = Math.max(0, dailyDoses - takenCount);
  const adherencePercent = dailyDoses > 0 ? round1((takenCount / dailyDoses) * 100) : 0;

  return {
    totalMedicines: list.length,
    dailyDoses,
    takenCount,
    remainingCount,
    adherencePercent,
  };
}
