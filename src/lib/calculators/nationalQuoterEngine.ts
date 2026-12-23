/**
 * Motor Actuarial y Geográfico Nacional Oficial — O Sanchez Seguros
 * Basado 100% en:
 *  - TARIFA FLEX PLUS POS 202607.xlsx (Base, Catalogos, Zonas, Formulas, Reglas de negocio)
 *  - FlexPlusPaquetes.xlsx (Paquete POS #209 Flex Plus: Zafiro, Esmeralda, Diamante)
 */

import {
  AXA_BASE_CAOBA_TABLE,
  AXA_CP_RANGES,
  AXA_EMER_ZONE_FACTORS,
  AXA_FAMILY_DISCOUNT_BY_COUNT,
  AXA_PAYMENT_MODES,
  AXA_POS_CONSTANTS,
  AXA_POS_DEDUCTIBLE_OPTIONS,
  AXA_POS_HOSPITAL_LEVELS,
  AXA_POS_SA_OPTIONS,
  AXA_POS_TABULADOR_OPTIONS,
  AXA_PRIMA_MATE_68000,
  AXA_STATES_CATALOG,
  AXA_TABULADOR_FACTORS,
  AXA_ZONA_NIVEL_FACTORS,
  type AxaCatalogHospitalLevel,
  type AxaDeductible,
  type AxaInsuredSum,
  type AxaPosHospitalLevel,
  type AxaTabulador,
} from "./axaFlexPlusPos202607Data";

export {
  AXA_POS_CONSTANTS,
  AXA_POS_DEDUCTIBLE_OPTIONS,
  AXA_POS_HOSPITAL_LEVELS,
  AXA_POS_SA_OPTIONS,
  AXA_POS_TABULADOR_OPTIONS,
  type AxaCatalogHospitalLevel,
  type AxaDeductible,
  type AxaInsuredSum,
  type AxaPosHospitalLevel,
  type AxaTabulador,
};

export interface ChildMemberInput {
  age: number;
  gender: "H" | "M"; // UI: "H" = Hombre/Niño, "M" = Mujer/Niña
}

export interface OptionalCoveragesInput {
  coberturaNacional?: boolean;
  maternidadExtendida?: boolean; // SA $68,000 (mujeres 15-45 años, deducible <= $56,500)
  asistenciaEnViajes?: boolean;  // SAV ($149.93 neto por asegurado)
  proteccionDental?: boolean;    // PDI ($1,672.00 neto por asegurado)
  clienteDistinguido?: boolean;  // DIST (según tabla Base por asegurado)
}

export interface QuoterProfile {
  target: "solo" | "pareja" | "familia" | "padres";
  titularAge: number;
  titularGender: "H" | "M";
  partnerAge?: number;
  partnerGender?: "H" | "M";
  children?: ChildMemberInput[];
  childrenAges?: number[]; // Compatibilidad hacia atrás
  zipCode: string;
  deductible: number;      // 20500 | 27500 | 39500 | 56500 | 72500
  insuredSum?: number;     // 37500000 | 69500000 | 96500000 | 134000000 | 180000000
  tabulador?: AxaTabulador; // "Cedro" | "Caoba" | "Roble" | "Roble +50%"
  optionalCoverages?: OptionalCoveragesInput;
}

export interface StateInfo {
  name: string;
  zone: number; // Zona Tarifaria Oficial AXA (1 a 12)
  zoneName: string;
  isZone1DefaultCoNa: boolean;
  isExactCpMatch: boolean;
  topHospitals: string[];
}

export interface PaymentScheduleOption {
  mode: "Anual" | "Semestral" | "Trimestral" | "Mensual";
  surchargeRate: number;
  numPayments: number;
  surchargeAmount: number;
  ivaAmount: number;
  annualizedTotal: number;
  firstPayment: number;
  subsequentPayment: number;
  averagePayment: number;
}

export interface CoverageBreakdown {
  basica: number;
  mefo: number;
  emer: number;
  cgmm: number;
  ded0: number;
  cona: number;
  mate: number;
  sav: number;
  pdi: number;
  dist: number;
  primaTarifaTotal: number;
  familyDiscountRate: number;
  familyDiscountAmount: number;
  primaSubtotal: number; // Prima Neta después de descuentos
  derechoPoliza: number;
  ivaAnual: number;
}

export interface CalculatedPlan {
  id: string;
  level: AxaPosHospitalLevel;
  name: string;
  insurer: string;
  tagline: string;
  badge?: string;
  isRecommended?: boolean;
  hospitalLevel: string;
  hospitalsIncluded: string[];
  deductible: AxaDeductible;
  tabulador: AxaTabulador;
  coinsurance: string;
  coinsuranceMax: number;
  insuredSumValue: AxaInsuredSum;
  insuredSum: string;
  // Montos exactos al centavo (2 decimales)
  annualTotal: number;
  monthlyFirstPayment: number;
  monthlySubsequentPayment: number;
  monthlyAnnualizedTotal: number;
  monthlyPayment: number; // Pago subsecuente mensual (11 meses) para referencia rápida
  monthlyAverage: number; // Promedio mensual (Total anualizado / 12)
  savingsVsIndividual: number;
  breakdown: CoverageBreakdown;
  paymentOptions: {
    anual: PaymentScheduleOption;
    semestral: PaymentScheduleOption;
    trimestral: PaymentScheduleOption;
    mensual: PaymentScheduleOption;
  };
  highlights: string[];
}

export interface BusinessRulesStatus {
  isZone1: boolean;
  coberturaNacionalIncludedFree: boolean;
  hasEligibleMaternityFemale: boolean;
  eligibleMaternityCount: number;
  isMaternityAllowedByDeductible: boolean;
  canSelectMaternity: boolean;
  maternityApplied: boolean;
  familyDiscountRate: number;
  eligibleFamilyMembersCount: number;
}

export interface QuoteCalculationResult {
  state: StateInfo;
  city: string;
  totalMembers: number;
  membersSummary: string;
  insuredSum: AxaInsuredSum;
  deductible: AxaDeductible;
  tabulador: AxaTabulador;
  optionalCoverages: Required<OptionalCoveragesInput>;
  rulesStatus: BusinessRulesStatus;
  plans: CalculatedPlan[];
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

const STATE_TOP_HOSPITALS: Record<string, string[]> = {
  "Ciudad de Mexico": [
    "Centro Médico ABC (Santa Fe y Observatorio)",
    "Médica Sur",
    "Hospital Español",
    "Hospitales Ángeles (Pedregal, Metropolitano, Universidad)",
  ],
  "México": [
    "Hospitales Ángeles Lomas e Interlomas",
    "Hospital San José Satélite",
    "Star Médica Tlalnepantla y Luna Parc",
  ],
  "Nuevo León": [
    "Hospital Zambrano Hellion (TecSalud)",
    "Hospital San José TecSalud",
    "Hospitales Ángeles Valle Oriente",
    "Doctors Hospital y Christus Muguerza Alta Especialidad",
  ],
  "Jalisco": [
    "Hospital Puerta de Hierro (Andares y Sur)",
    "Hospital San Javier",
    "Hospitales Ángeles del Carmen",
    "Hospital Real San José",
  ],
  "Sonora": [
    "Hospital CIMA Hermosillo",
    "Hospital San José (Hermosillo, Ciudad Obregón, Navojoa y Guaymas)",
    "Clínica del Noroeste",
    "Hospital San Diego de Alcalá",
  ],
  "Querétaro": [
    "Hospitales Ángeles Querétaro y Centro Sur",
    "Hospital San José de Querétaro",
    "Star Médica Querétaro y Hospital H+",
  ],
  "Puebla": [
    "Hospitales Ángeles Puebla",
    "Hospital Puebla",
    "Christus Muguerza Betania y UPAEP",
  ],
  "Baja California": [
    "Hospitales Ángeles Tijuana",
    "Hospital del Prado",
    "Hospital Almater Mexicali",
  ],
  "Baja California Sur": [
    "Hospital H+ Los Cabos",
    "BlueNet Hospitals Cabo",
    "Hospital Fidepaz La Paz",
  ],
  "Sinaloa": [
    "Hospitales Ángeles Culiacán",
    "Hospital CEMSI",
    "Hospital Sharp Mazatlán",
  ],
  "Chihuahua": [
    "Hospitales Ángeles Chihuahua y Ciudad Juárez",
    "Star Médica Chihuahua y Juárez",
    "Christus Muguerza del Parque",
  ],
  "Coahuila de Zaragoza": [
    "Hospitales Ángeles Torreón",
    "Christus Muguerza Saltillo",
    "Sanatorio Español",
  ],
  "Quintana Roo": [
    "Hospital Galenia Cancún",
    "Hospiten Cancún y Riviera Maya",
    "Amerimed y Costamed",
  ],
  "Yucatán": [
    "Hospital Faro del Mayab (Christus Muguerza)",
    "Star Médica Mérida",
    "Clínica de Mérida",
  ],
  "Guanajuato": [
    "Hospitales Ángeles León",
    "Hospital Médica Campestre",
    "Hospital Aranda de la Parra y MAC",
  ],
  "San Luis Potosí": [
    "Hospitales Ángeles San Luis Potosí",
    "Hospital Lomas de San Luis",
    "Star Médica San Luis Potosí",
  ],
  "Aguascalientes": [
    "Star Médica Aguascalientes",
    "Hospital MAC Aguascalientes",
    "Clínica Médica Norte",
  ],
  "Tamaulipas": [
    "Hospitales Ángeles Tampico",
    "Hospital CEMAIN Tampico",
    "Christus Muguerza Reynosa",
  ],
};

function getHospitalsForState(stateName: string): string[] {
  return (
    STATE_TOP_HOSPITALS[stateName] || [
      `Hospitales privados certificados por AXA en ${stateName}`,
      "Hospitales Ángeles, Star Médica y MAC de la región",
      "Clínicas de convenio con pago directo en urgencias y hospitalización",
    ]
  );
}

/**
 * Busca el Código Postal en los 31,531 C.P. oficiales de AXA (comprimidos en 107 rangos).
 * Si el usuario ingresa un C.P. intermedio no listado en catálogo, asigna el rango contiguo más cercano del mismo estado.
 */
export function getStateFromZipCode(zip: string): StateInfo {
  const digits = (zip || "").replace(/\D/g, "");
  const cleanZip = (digits.length > 0 ? digits : "83205").padStart(5, "0").slice(0, 5);
  const cpNum = parseInt(cleanZip, 10);

  let lo = 0;
  let hi = AXA_CP_RANGES.length - 1;
  let matchedRange: readonly [number, number, number, number] | null = null;
  let isExact = false;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const rng = AXA_CP_RANGES[mid];
    if (cpNum < rng[0]) {
      hi = mid - 1;
    } else if (cpNum > rng[1]) {
      lo = mid + 1;
    } else {
      matchedRange = rng;
      isExact = true;
      break;
    }
  }

  if (!matchedRange) {
    // Fallback al rango más cercano (priorizando mismo prefijo de 2 dígitos si existe)
    const prefix2 = Math.floor(cpNum / 1000);
    let bestDist = Infinity;
    for (const rng of AXA_CP_RANGES) {
      const rngPrefix = Math.floor(rng[0] / 1000);
      const dist =
        (cpNum < rng[0] ? rng[0] - cpNum : cpNum - rng[1]) +
        (rngPrefix === prefix2 ? 0 : 100000);
      if (dist < bestDist) {
        bestDist = dist;
        matchedRange = rng;
      }
    }
  }

  const finalRange = matchedRange || [83000, 85999, AXA_STATES_CATALOG.indexOf("Sonora"), 12];
  const rawStateName = AXA_STATES_CATALOG[finalRange[2]] || "Sonora";
  const displayStateName =
    rawStateName === "Ciudad de Mexico"
      ? "Ciudad de México"
      : rawStateName === "México"
      ? "Estado de México"
      : rawStateName === "Coahuila de Zaragoza"
      ? "Coahuila"
      : rawStateName === "Michoacán de Ocampo"
      ? "Michoacán"
      : rawStateName === "Veracruz de Ignacio de la Llave"
      ? "Veracruz"
      : rawStateName;

  const zone = finalRange[3];

  return {
    name: displayStateName,
    zone,
    zoneName: `Zona Tarifaria AXA ${zone}`,
    isZone1DefaultCoNa: zone === 1,
    isExactCpMatch: isExact,
    topHospitals: getHospitalsForState(rawStateName),
  };
}

function normalizeInsuredSum(sa?: number): AxaInsuredSum {
  if (sa && (AXA_POS_SA_OPTIONS as readonly number[]).includes(sa)) {
    return sa as AxaInsuredSum;
  }
  return 96500000;
}

function normalizeDeductible(ded?: number): AxaDeductible {
  if (ded && (AXA_POS_DEDUCTIBLE_OPTIONS as readonly number[]).includes(ded)) {
    return ded as AxaDeductible;
  }
  return 27500;
}

function normalizeTabulador(tab?: string): AxaTabulador {
  if (tab && (AXA_POS_TABULADOR_OPTIONS as readonly string[]).includes(tab)) {
    return tab as AxaTabulador;
  }
  return "Roble";
}

function clampPosAge(age: number): number {
  if (isNaN(age) || age < 0) return 0;
  if (age > AXA_POS_CONSTANTS.maxNewBusinessAge) return AXA_POS_CONSTANTS.maxNewBusinessAge;
  return Math.floor(age);
}

/** Convierte género UI ("H" = Hombre, "M" = Mujer) a código AXA Excel ("M" = Masculino, "F" = Femenino) */
export function uiGenderToAxaSex(uiGender: "H" | "M"): "M" | "F" {
  return uiGender === "H" ? "M" : "F";
}

export function formatInsuredSumLabel(sa: AxaInsuredSum): string {
  const millions = sa / 1_000_000;
  return `$${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)} MDP ($${sa.toLocaleString("es-MX")} MXN)`;
}

export function formatShortInsuredSum(sa: AxaInsuredSum): string {
  const millions = sa / 1_000_000;
  return `$${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)} MDP`;
}

export interface InternalMemberSpec {
  age: number;
  axaSex: "M" | "F";
  uiGender: "H" | "M";
  label: string;
  appliesFamilyDiscount: boolean; // Parentesco: Titular/Conyuge/Hijo/Hija = true; Padre/Madre = false
}

export interface ExactPlanCalculationParams {
  zone: number;
  hospitalLevel: AxaCatalogHospitalLevel;
  insuredSum: AxaInsuredSum;
  deductible: AxaDeductible;
  tabulador: AxaTabulador;
  members: InternalMemberSpec[];
  includeMefo?: boolean;
  includeEmer?: boolean;
  includeCgmm?: boolean;
  includeDed0?: boolean;
  includeCona?: boolean;
  includeMate68k?: boolean;
  includeSav?: boolean;
  includePdi?: boolean;
  includeDist?: boolean;
  extraNetCoveragesBeforeDiscount?: number; // Útil para pruebas de auditoría con ATEX/ECE
}

export function buildPaymentSchedule(
  mode: "Anual" | "Semestral" | "Trimestral" | "Mensual",
  primaSubtotal: number,
  derechoPoliza: number
): PaymentScheduleOption {
  const [surchargeRate, numPayments] = AXA_PAYMENT_MODES[mode];
  const surchargeAmount = round2(primaSubtotal * surchargeRate);

  if (numPayments === 1) {
    const ivaAmount = round2((primaSubtotal + surchargeAmount + derechoPoliza) * AXA_POS_CONSTANTS.ivaRate);
    const annualizedTotal = round2(primaSubtotal + surchargeAmount + derechoPoliza + ivaAmount);
    return {
      mode,
      surchargeRate,
      numPayments,
      surchargeAmount,
      ivaAmount,
      annualizedTotal,
      firstPayment: annualizedTotal,
      subsequentPayment: 0,
      averagePayment: annualizedTotal,
    };
  }

  // Fórmula exacta validada contra tabla "Opciones de pago" de AXA:
  // Pago subsecuente = ((Prima Subtotal + Recargo) * 1.16) / NumPagos
  // Primer pago = Pago subsecuente + (Derecho de Póliza * 1.16)
  // Prima total anual = Primer pago + Pago subsecuente * (NumPagos - 1)
  const subsequentPayment = round2(
    ((primaSubtotal + surchargeAmount) * (1 + AXA_POS_CONSTANTS.ivaRate)) / numPayments
  );
  const firstPayment = round2(subsequentPayment + derechoPoliza * (1 + AXA_POS_CONSTANTS.ivaRate));
  const annualizedTotal = round2(firstPayment + subsequentPayment * (numPayments - 1));
  const ivaAmount = round2((primaSubtotal + surchargeAmount + derechoPoliza) * AXA_POS_CONSTANTS.ivaRate);
  const averagePayment = round2(annualizedTotal / numPayments);

  return {
    mode,
    surchargeRate,
    numPayments,
    surchargeAmount,
    ivaAmount,
    annualizedTotal,
    firstPayment,
    subsequentPayment,
    averagePayment,
  };
}

/**
 * Calcula al centavo exacto cualquier combinación oficial de AXA Flex Plus POS (hoja Formulas).
 */
export function calculateExactAxaPosPlan(params: ExactPlanCalculationParams): {
  breakdown: CoverageBreakdown;
  paymentOptions: {
    anual: PaymentScheduleOption;
    semestral: PaymentScheduleOption;
    trimestral: PaymentScheduleOption;
    mensual: PaymentScheduleOption;
  };
} {
  const {
    zone,
    hospitalLevel,
    insuredSum,
    deductible,
    tabulador,
    members,
    includeMefo = true,
    includeEmer = true,
    includeCgmm = true,
    includeDed0 = true,
    includeCona = false,
    includeMate68k = false,
    includeSav = false,
    includePdi = false,
    includeDist = false,
    extraNetCoveragesBeforeDiscount = 0,
  } = params;

  const saIdx = AXA_POS_SA_OPTIONS.indexOf(insuredSum);
  const dedIdx = AXA_POS_DEDUCTIBLE_OPTIONS.indexOf(deductible);
  const tabFactor = AXA_TABULADOR_FACTORS[tabulador];

  const [factorBase, factorCona] = AXA_ZONA_NIVEL_FACTORS[zone][hospitalLevel];
  const factorEmer = AXA_EMER_ZONE_FACTORS[zone];

  const eligibleFamilyCount = members.filter((m) => m.appliesFamilyDiscount).length;
  const familyDiscountRate =
    eligibleFamilyCount > 0
      ? AXA_FAMILY_DISCOUNT_BY_COUNT[Math.min(20, eligibleFamilyCount)] ?? 0
      : 0;

  let sumBasica = 0;
  let sumMefo = 0;
  let sumEmer = 0;
  let sumCgmm = 0;
  let sumDed0 = 0;
  let sumCona = 0;
  let sumMate = 0;
  let sumSav = 0;
  let sumPdi = 0;
  let sumDist = 0;
  let sumTarifaTotal = 0;
  let sumFamilyDiscount = 0;

  for (const member of members) {
    const clampedAge = clampPosAge(member.age);
    const sexIdx = member.axaSex === "M" ? 0 : 1;
    const flatIdx = ((clampedAge * 2 + sexIdx) * 5 + saIdx) * 5 + dedIdx;
    const [rawBas, rawMefo, rawEmer, rawCgmm, , rawDed0, rawDist] = AXA_BASE_CAOBA_TABLE[flatIdx];

    const tBasica = rawBas * tabFactor * factorBase;
    const tMefo = includeMefo ? rawMefo * factorBase : 0;
    const tEmer = includeEmer ? rawEmer * factorEmer : 0;
    const tCgmm = includeCgmm ? rawCgmm * tabFactor * factorBase : 0;
    const tDed0 = includeDed0 ? rawDed0 : 0;
    // Regla Zona 1: FACTOR_CONA ya es 0 en Zona 1
    const tCona = includeCona && zone !== 1 ? tBasica * factorCona : 0;
    // Regla Maternidad Extendida $68,000: mujeres 15-45 años y deducible != $72,500
    const tMate =
      includeMate68k &&
      deductible !== 72500 &&
      member.axaSex === "F" &&
      clampedAge >= 15 &&
      clampedAge <= 45
        ? AXA_PRIMA_MATE_68000[clampedAge] || 0
        : 0;
    const tSav = includeSav ? AXA_POS_CONSTANTS.primaSav : 0;
    const tPdi = includePdi ? AXA_POS_CONSTANTS.primaPdi : 0;
    const tDist = includeDist ? rawDist : 0;

    const memberPrimaTarifa =
      tBasica + tMefo + tEmer + tCgmm + tDed0 + tCona + tMate + tSav + tPdi + tDist;
    const memberDiscount = member.appliesFamilyDiscount
      ? memberPrimaTarifa * familyDiscountRate
      : 0;

    sumBasica += tBasica;
    sumMefo += tMefo;
    sumEmer += tEmer;
    sumCgmm += tCgmm;
    sumDed0 += tDed0;
    sumCona += tCona;
    sumMate += tMate;
    sumSav += tSav;
    sumPdi += tPdi;
    sumDist += tDist;
    sumTarifaTotal += memberPrimaTarifa;
    sumFamilyDiscount += memberDiscount;
  }

  if (extraNetCoveragesBeforeDiscount > 0) {
    sumTarifaTotal += extraNetCoveragesBeforeDiscount;
    if (eligibleFamilyCount === members.length && familyDiscountRate > 0) {
      sumFamilyDiscount += extraNetCoveragesBeforeDiscount * familyDiscountRate;
    }
  }

  const primaTarifaTotal = round2(sumTarifaTotal);
  const familyDiscountAmount = round2(sumFamilyDiscount);
  const primaSubtotal = round2(sumTarifaTotal - sumFamilyDiscount);
  const derechoPoliza = AXA_POS_CONSTANTS.derechoPoliza;

  const anual = buildPaymentSchedule("Anual", primaSubtotal, derechoPoliza);
  const semestral = buildPaymentSchedule("Semestral", primaSubtotal, derechoPoliza);
  const trimestral = buildPaymentSchedule("Trimestral", primaSubtotal, derechoPoliza);
  const mensual = buildPaymentSchedule("Mensual", primaSubtotal, derechoPoliza);

  return {
    breakdown: {
      basica: round2(sumBasica),
      mefo: round2(sumMefo),
      emer: round2(sumEmer),
      cgmm: round2(sumCgmm),
      ded0: round2(sumDed0),
      cona: round2(sumCona),
      mate: round2(sumMate),
      sav: round2(sumSav),
      pdi: round2(sumPdi),
      dist: round2(sumDist),
      primaTarifaTotal,
      familyDiscountRate,
      familyDiscountAmount,
      primaSubtotal,
      derechoPoliza,
      ivaAnual: anual.ivaAmount,
    },
    paymentOptions: {
      anual,
      semestral,
      trimestral,
      mensual,
    },
  };
}

/**
 * Función principal del Cotizador Nacional en Línea:
 * Genera los 3 planes oficiales de FlexPlusPaquetes.xlsx: Zafiro, Esmeralda y Diamante.
 */
export function calculateNationalQuote(profile: QuoterProfile): QuoteCalculationResult {
  const state = getStateFromZipCode(profile.zipCode);
  const insuredSum = normalizeInsuredSum(profile.insuredSum);
  const deductible = normalizeDeductible(profile.deductible);
  const tabulador = normalizeTabulador(profile.tabulador);

  const isParentPolicy = profile.target === "padres";

  // Construir lista de integrantes con sexo real y parentesco para Descuento Familiar
  const members: InternalMemberSpec[] = [];
  members.push({
    age: clampPosAge(profile.titularAge),
    uiGender: profile.titularGender,
    axaSex: uiGenderToAxaSex(profile.titularGender),
    label: isParentPolicy ? "Familiar Asegurado" : "Titular",
    // Regla Catalogos Parentesco: Padre/Madre tienen APLICA = 0 (no aplica descuento familiar)
    appliesFamilyDiscount: !isParentPolicy,
  });

  if ((profile.target === "pareja" || profile.target === "familia") && profile.partnerAge !== undefined) {
    const pGender = profile.partnerGender || (profile.titularGender === "H" ? "M" : "H");
    members.push({
      age: clampPosAge(profile.partnerAge),
      uiGender: pGender,
      axaSex: uiGenderToAxaSex(pGender),
      label: "Cónyuge",
      appliesFamilyDiscount: true,
    });
  }

  if (profile.target === "familia") {
    const childList: ChildMemberInput[] =
      profile.children && profile.children.length > 0
        ? profile.children
        : (profile.childrenAges || []).map((age) => ({ age, gender: "H" as const }));

    childList.forEach((child, idx) => {
      const cGender = child.gender === "M" ? "M" : "H";
      members.push({
        age: clampPosAge(child.age),
        uiGender: cGender,
        axaSex: uiGenderToAxaSex(cGender),
        label: `${cGender === "H" ? "Hijo" : "Hija"} ${idx + 1}`,
        appliesFamilyDiscount: true,
      });
    });
  }

  // Evaluar reglas de negocio (Zona 1 y Maternidad Extendida)
  const isZone1 = state.zone === 1;
  const eligibleMaternityFemales = members.filter(
    (m) => m.axaSex === "F" && m.age >= 15 && m.age <= 45
  );
  const hasEligibleMaternityFemale = eligibleMaternityFemales.length > 0;
  const isMaternityAllowedByDeductible = deductible !== 72500;
  const canSelectMaternity = hasEligibleMaternityFemale && isMaternityAllowedByDeductible;

  const rawOpt = profile.optionalCoverages || {};
  const effectiveOptional: Required<OptionalCoveragesInput> = {
    coberturaNacional: isZone1 ? true : Boolean(rawOpt.coberturaNacional),
    maternidadExtendida: canSelectMaternity ? Boolean(rawOpt.maternidadExtendida) : false,
    asistenciaEnViajes: Boolean(rawOpt.asistenciaEnViajes),
    proteccionDental: Boolean(rawOpt.proteccionDental),
    clienteDistinguido: Boolean(rawOpt.clienteDistinguido),
  };

  const eligibleFamilyMembersCount = members.filter((m) => m.appliesFamilyDiscount).length;
  const familyDiscountRate =
    eligibleFamilyMembersCount > 0
      ? AXA_FAMILY_DISCOUNT_BY_COUNT[Math.min(20, eligibleFamilyMembersCount)] ?? 0
      : 0;

  const rulesStatus: BusinessRulesStatus = {
    isZone1,
    coberturaNacionalIncludedFree: isZone1,
    hasEligibleMaternityFemale,
    eligibleMaternityCount: eligibleMaternityFemales.length,
    isMaternityAllowedByDeductible,
    canSelectMaternity,
    maternityApplied: effectiveOptional.maternidadExtendida,
    familyDiscountRate,
    eligibleFamilyMembersCount,
  };

  const levelMeta: Record<
    AxaPosHospitalLevel,
    {
      id: string;
      name: string;
      tagline: string;
      badge: string;
      isRecommended?: boolean;
      hospitalLevelLabel: string;
      hospitals: string[];
      extraHighlight: string;
    }
  > = {
    Zafiro: {
      id: "axa-flex-zafiro",
      name: "AXA Flex Plus Zafiro",
      tagline: "Protección médica integral en gama Zafiro con la inversión más accesible.",
      badge: "Más Accesible",
      hospitalLevelLabel: "Nivel Hospitalario Zafiro",
      hospitals: [
        `Hospitales y clínicas certificadas gama Zafiro en ${state.name}`,
        "Atención de urgencias médicas 24/7 con pago directo",
        "Medicamentos fuera del hospital y Deducible $0 por accidente",
      ],
      extraHighlight: "Acceso a red hospitalaria funcional gama Zafiro",
    },
    Esmeralda: {
      id: "axa-flex-esmeralda",
      name: "AXA Flex Plus Esmeralda",
      tagline: "El equilibrio perfecto: hospitales privados de prestigio y costo óptimo.",
      badge: "Opción Más Elegida",
      isRecommended: true,
      hospitalLevelLabel: "Nivel Hospitalario Esmeralda",
      hospitals: [
        ...state.topHospitals.slice(0, 2),
        `Red hospitalaria amplia nivel Esmeralda en ${state.name}`,
      ],
      extraHighlight: `Hospitales de prestigio nivel Esmeralda en ${state.name}`,
    },
    Diamante: {
      id: "axa-flex-diamante",
      name: "AXA Flex Plus Diamante",
      tagline: "Máxima cobertura hospitalaria en los centros médicos más exclusivos del país.",
      badge: "Máxima Cobertura VIP",
      hospitalLevelLabel: "Nivel Hospitalario Diamante",
      hospitals: [
        ...state.topHospitals,
        "Acceso a hospitales de alta especialidad gama Diamante",
      ],
      extraHighlight: "Acceso superior a hospitales privados gama Diamante",
    },
  };

  const plans: CalculatedPlan[] = AXA_POS_HOSPITAL_LEVELS.map((level) => {
    const meta = levelMeta[level];
    const exact = calculateExactAxaPosPlan({
      zone: state.zone,
      hospitalLevel: level,
      insuredSum,
      deductible,
      tabulador,
      members,
      includeMefo: true,
      includeEmer: true,
      includeCgmm: true,
      includeDed0: true,
      includeCona: effectiveOptional.coberturaNacional,
      includeMate68k: effectiveOptional.maternidadExtendida,
      includeSav: effectiveOptional.asistenciaEnViajes,
      includePdi: effectiveOptional.proteccionDental,
      includeDist: effectiveOptional.clienteDistinguido,
    });

    const highlights: string[] = [
      meta.extraHighlight,
      `Tabulador médico ${tabulador} · Suma asegurada ${formatShortInsuredSum(insuredSum)}`,
      "Incluye Medicamentos fuera del hospital y Deducible $0 por Accidente",
      "Emergencia en el Extranjero y Complicaciones de GMM amparadas",
    ];

    if (effectiveOptional.coberturaNacional) {
      highlights.push(
        isZone1
          ? "Cobertura Nacional incluida sin costo adicional (Zona 1)"
          : "Cobertura Nacional activa (sin penalización por cambio de zona)"
      );
    }
    if (effectiveOptional.maternidadExtendida) {
      highlights.push("Maternidad Extendida activa por $68,000 MXN");
    }
    if (effectiveOptional.asistenciaEnViajes) {
      highlights.push("Servicio de Asistencia en Viajes incluido");
    }
    if (effectiveOptional.proteccionDental) {
      highlights.push("Protección Dental Integral incluida");
    }
    if (effectiveOptional.clienteDistinguido) {
      highlights.push("Beneficio Cliente Distinguido (ascenso a suite)");
    }
    if (exact.breakdown.familyDiscountAmount > 0) {
      highlights.push(
        `Descuento familiar oficial del ${Math.round(familyDiscountRate * 100)}% aplicado (-$${exact.breakdown.familyDiscountAmount.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
      );
    }

    // Ahorro vs pólizas individuales separadas (descuento familiar + derechos de póliza adicionales ahorrados, con IVA)
    const extraPoliciesSaved = Math.max(0, members.length - 1);
    const savingsVsIndividual = round2(
      (exact.breakdown.familyDiscountAmount + extraPoliciesSaved * AXA_POS_CONSTANTS.derechoPoliza) *
        (1 + AXA_POS_CONSTANTS.ivaRate)
    );

    return {
      id: meta.id,
      level,
      name: meta.name,
      insurer: "AXA Seguros",
      tagline: meta.tagline,
      badge: meta.badge,
      isRecommended: meta.isRecommended,
      hospitalLevel: meta.hospitalLevelLabel,
      hospitalsIncluded: meta.hospitals,
      deductible,
      tabulador,
      coinsurance: "10%",
      coinsuranceMax: AXA_POS_CONSTANTS.topeCoaseguro,
      insuredSumValue: insuredSum,
      insuredSum: `${formatShortInsuredSum(insuredSum)} MXN`,
      annualTotal: exact.paymentOptions.anual.annualizedTotal,
      monthlyFirstPayment: exact.paymentOptions.mensual.firstPayment,
      monthlySubsequentPayment: exact.paymentOptions.mensual.subsequentPayment,
      monthlyAnnualizedTotal: exact.paymentOptions.mensual.annualizedTotal,
      monthlyPayment: exact.paymentOptions.mensual.subsequentPayment,
      monthlyAverage: exact.paymentOptions.mensual.averagePayment,
      savingsVsIndividual,
      breakdown: exact.breakdown,
      paymentOptions: exact.paymentOptions,
      highlights,
    };
  });

  const membersSummary =
    members.length === 1
      ? `1 integrante (${members[0].uiGender === "H" ? "Hombre" : "Mujer"} de ${members[0].age} años)`
      : `${members.length} integrantes (${members
          .map((m) => `${m.label}: ${m.uiGender === "H" ? "H" : "M"} ${m.age}a`)
          .join(", ")})`;

  return {
    state,
    city: state.name,
    totalMembers: members.length,
    membersSummary,
    insuredSum,
    deductible,
    tabulador,
    optionalCoverages: effectiveOptional,
    rulesStatus,
    plans,
  };
}
