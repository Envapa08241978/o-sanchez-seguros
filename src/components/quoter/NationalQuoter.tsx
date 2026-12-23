"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  AXA_POS_CONSTANTS,
  AXA_POS_DEDUCTIBLE_OPTIONS,
  AXA_POS_SA_OPTIONS,
  AXA_POS_TABULADOR_OPTIONS,
  getStateFromZipCode,
  calculateNationalQuote,
  formatShortInsuredSum,
  type AxaDeductible,
  type AxaInsuredSum,
  type AxaTabulador,
  type CalculatedPlan,
  type ChildMemberInput,
  type OptionalCoveragesInput,
  type QuoteCalculationResult,
} from "@/lib/calculators/nationalQuoterEngine";
import { SITE_CONFIG } from "@/utils/constants";

type TargetOption = "solo" | "pareja" | "familia" | "padres";

function formatMoney(amount: number): string {
  return amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function NationalQuoter() {
  const [step, setStep] = useState<number>(1);
  const [target, setTarget] = useState<TargetOption>("solo");
  const [titularAge, setTitularAge] = useState<number>(35);
  const [titularGender, setTitularGender] = useState<"H" | "M">("H");
  const [partnerAge, setPartnerAge] = useState<number>(33);
  const [partnerGender, setPartnerGender] = useState<"H" | "M">("M");
  const [children, setChildren] = useState<ChildMemberInput[]>([{ age: 5, gender: "H" }]);
  const [zipCode, setZipCode] = useState<string>("83205"); // Hermosillo por defecto, editable

  // Controles Oficiales AXA Flex Plus POS en pantalla de resultados
  const [selectedInsuredSum, setSelectedInsuredSum] = useState<AxaInsuredSum>(96500000);
  const [selectedDeductible, setSelectedDeductible] = useState<AxaDeductible>(27500);
  const [selectedTabulador, setSelectedTabulador] = useState<AxaTabulador>("Roble");
  const [optionalCoverages, setOptionalCoverages] = useState<OptionalCoveragesInput>({
    coberturaNacional: false,
    maternidadExtendida: false,
    asistenciaEnViajes: false,
    proteccionDental: false,
    clienteDistinguido: false,
  });
  const [paymentMode, setPaymentMode] = useState<"annual" | "monthly">("annual");

  // Lead Gate inputs
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [privacyConsent, setPrivacyConsent] = useState<boolean>(true);

  // Captcha & Anti-Robots
  const [captchaChallenge, setCaptchaChallenge] = useState<{ num1: number; num2: number }>({
    num1: 4,
    num2: 3,
  });
  const [captchaInput, setCaptchaInput] = useState<string>("");
  const [honeypot, setHoneypot] = useState<string>("");

  const generateNewCaptcha = () => {
    const n1 = Math.floor(Math.random() * 8) + 2;
    const n2 = Math.floor(Math.random() * 8) + 1;
    setCaptchaChallenge({ num1: n1, num2: n2 });
    setCaptchaInput("");
  };

  useEffect(() => {
    generateNewCaptcha();
  }, []);

  // Regla de Negocio: Si cambia deducible a $72,500, desactivar Maternidad Extendida automáticamente
  useEffect(() => {
    if (selectedDeductible === 72500 && optionalCoverages.maternidadExtendida) {
      setOptionalCoverages((prev) => ({ ...prev, maternidadExtendida: false }));
    }
  }, [selectedDeductible, optionalCoverages.maternidadExtendida]);

  // Status
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [hasUnlockedResults, setHasUnlockedResults] = useState<boolean>(false);

  const minTitularAge = target === "padres" ? 0 : 18;
  const maxAllowedAge = AXA_POS_CONSTANTS.maxNewBusinessAge; // 64 años (regla oficial AXA nuevo negocio)

  // Autodetección en tiempo real del estado y Zona AXA (1 a 12) por Código Postal
  const detectedState = useMemo(() => {
    return getStateFromZipCode(zipCode || "83205");
  }, [zipCode]);

  // Recalcular en tiempo real al cambiar Suma Asegurada, Deducible, Tabulador o Coberturas Opcionales
  const liveQuote = useMemo<QuoteCalculationResult | null>(() => {
    if (!hasUnlockedResults) return null;
    return calculateNationalQuote({
      target,
      titularAge: Math.min(maxAllowedAge, Math.max(minTitularAge, titularAge || minTitularAge)),
      titularGender,
      partnerAge:
        target === "pareja" || target === "familia"
          ? Math.min(maxAllowedAge, Math.max(18, partnerAge || 18))
          : undefined,
      partnerGender: target === "pareja" || target === "familia" ? partnerGender : undefined,
      children: target === "familia" ? children : undefined,
      zipCode,
      deductible: selectedDeductible,
      insuredSum: selectedInsuredSum,
      tabulador: selectedTabulador,
      optionalCoverages,
    });
  }, [
    hasUnlockedResults,
    target,
    titularAge,
    minTitularAge,
    maxAllowedAge,
    titularGender,
    partnerAge,
    partnerGender,
    children,
    zipCode,
    selectedDeductible,
    selectedInsuredSum,
    selectedTabulador,
    optionalCoverages,
  ]);

  const handleAddChild = () => {
    if (children.length < 6) {
      setChildren([...children, { age: 3, gender: children.length % 2 === 0 ? "M" : "H" }]);
    }
  };

  const handleRemoveChild = (index: number) => {
    setChildren(children.filter((_, idx) => idx !== index));
  };

  const handleChildAgeChange = (index: number, age: number) => {
    const updated = [...children];
    updated[index] = { ...updated[index], age: Math.min(maxAllowedAge, Math.max(0, age)) };
    setChildren(updated);
  };

  const handleChildGenderChange = (index: number, gender: "H" | "M") => {
    const updated = [...children];
    updated[index] = { ...updated[index], gender };
    setChildren(updated);
  };

  const toggleOptionalCoverage = (key: keyof OptionalCoveragesInput) => {
    setOptionalCoverages((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      setErrorMessage("Por favor llena todos los campos de contacto.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setErrorMessage("Ingresa un número de teléfono o WhatsApp válido a 10 dígitos.");
      return;
    }
    if (!privacyConsent) {
      setErrorMessage("Debes aceptar el aviso de privacidad para continuar.");
      return;
    }

    if (honeypot.trim() !== "") {
      setErrorMessage("Detección de bot activada.");
      return;
    }

    const expectedCaptcha = captchaChallenge.num1 + captchaChallenge.num2;
    if (!captchaInput.trim() || parseInt(captchaInput, 10) !== expectedCaptcha) {
      setErrorMessage(
        `Por favor resuelve la verificación de seguridad (${captchaChallenge.num1} + ${captchaChallenge.num2}) para continuar.`
      );
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    try {
      const safeTitularAge = Math.min(maxAllowedAge, Math.max(minTitularAge, titularAge || minTitularAge));
      const safePartnerAge = Math.min(maxAllowedAge, Math.max(18, partnerAge || 18));

      const payload = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        target,
        titularAge: safeTitularAge,
        titularGender,
        partnerAge: target === "pareja" || target === "familia" ? safePartnerAge : undefined,
        partnerGender: target === "pareja" || target === "familia" ? partnerGender : undefined,
        children: target === "familia" ? children : undefined,
        zipCode,
        deductible: selectedDeductible,
        insuredSum: selectedInsuredSum,
        tabulador: selectedTabulador,
        optionalCoverages,
        botField: honeypot.trim() || undefined,
        captchaAnswer: parseInt(captchaInput, 10),
        captchaQuestion: `${captchaChallenge.num1} + ${captchaChallenge.num2}`,
      };

      const res = await fetch("/api/cotizador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Ocurrió un error al procesar la cotización.");
      }

      setHasUnlockedResults(true);
      setStep(5);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Error al conectar con el servidor.");
    } finally {
      setIsLoading(false);
    }
  };

  const generateWhatsAppLink = (plan: CalculatedPlan) => {
    const cleanPhone = SITE_CONFIG.whatsapp;
    const priceText =
      paymentMode === "monthly"
        ? `1er pago $${formatMoney(plan.monthlyFirstPayment)} MXN + 11 pagos de $${formatMoney(plan.monthlySubsequentPayment)} MXN/mes (Total anualizado: $${formatMoney(plan.monthlyAnnualizedTotal)} MXN)`
        : `$${formatMoney(plan.annualTotal)} MXN/año (Pago Anual con IVA y Derecho de Póliza incluidos)`;

    const activeExtras: string[] = [];
    if (liveQuote?.optionalCoverages.coberturaNacional) {
      activeExtras.push(
        liveQuote.rulesStatus.isZone1 ? "Cobertura Nacional (Zona 1)" : "Cobertura Nacional"
      );
    }
    if (liveQuote?.optionalCoverages.maternidadExtendida) {
      activeExtras.push("Maternidad Extendida ($68,000)");
    }
    if (liveQuote?.optionalCoverages.asistenciaEnViajes) {
      activeExtras.push("Asistencia en Viajes");
    }
    if (liveQuote?.optionalCoverages.proteccionDental) {
      activeExtras.push("Protección Dental Integral");
    }
    if (liveQuote?.optionalCoverages.clienteDistinguido) {
      activeExtras.push("Cliente Distinguido");
    }

    const extrasLine =
      activeExtras.length > 0 ? `\n➕ *Opcionales:* ${activeExtras.join(", ")}` : "";

    const text = `Hola Oscar, coticé en línea en *osanchezseguros.com* para *${detectedState.name}* (C.P. ${zipCode} · ${detectedState.zoneName}):

🛡️ *Plan AXA Flex Plus:* Nivel ${plan.level}
💰 *Prima Oficial:* ${priceText}
🏥 *Suma Asegurada:* ${formatShortInsuredSum(selectedInsuredSum)} MXN
💳 *Deducible:* $${selectedDeductible.toLocaleString("es-MX")} MXN · *Coaseguro:* 10% (Tope $64,000)
🩺 *Tabulador Médico:* ${selectedTabulador}${extrasLine}
👤 *Prospecto:* ${fullName}
📞 *Teléfono:* ${phone}
👥 *Integrantes:* ${liveQuote?.membersSummary || "1 persona"}

Me gustaría revisar las promociones de 3, 5 y 6 MSI y avanzar con mi solicitud.`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const seniorWhatsAppUrl = `https://wa.me/${SITE_CONFIG.whatsapp}?text=${encodeURIComponent(
    "Hola Oscar, me gustaría solicitar una cotización especial de Gastos Médicos Mayores para una persona de 65 años o más."
  )}`;

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6">
      {/* Barra de progreso */}
      <div className="mb-8 max-w-4xl mx-auto">
        <div className="flex items-center justify-between text-xs font-semibold text-brand mb-2">
          <span className="uppercase tracking-wider">
            {step === 5 ? "Tus Resultados Oficiales AXA Flex Plus" : `Paso ${step} de 4 · Cotizador Nacional`}
          </span>
          <span className="text-muted">{step === 5 ? "100%" : `${step * 25}%`}</span>
        </div>
        <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-500 rounded-full"
            style={{ width: `${step === 5 ? 100 : step * 25}%` }}
          />
        </div>
      </div>

      {/* ===================== PASO 1: ¿A QUIÉN QUIERES PROTEGER? ===================== */}
      {step === 1 && (
        <div className="max-w-4xl mx-auto bg-surface rounded-3xl p-6 sm:p-10 shadow-xl border border-border animate-fade-in-up">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-block px-3.5 py-1.5 bg-brand/10 text-brand text-xs font-bold rounded-full mb-3 uppercase tracking-wider">
              Paso 1 de 4
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-brand tracking-tight">
              ¿A quién deseas <span className="text-accent">proteger?</span>
            </h2>
            <p className="text-muted mt-2 text-sm sm:text-base">
              Cotiza al centavo con el tarifario oficial de AXA Flex Plus para toda la República Mexicana.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto mb-8">
            {/* Opción 1: Solo a mí */}
            <button
              type="button"
              onClick={() => {
                setTarget("solo");
                if (titularAge < 18) setTitularAge(35);
              }}
              className={`flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all ${
                target === "solo"
                  ? "border-accent bg-accent/5 shadow-md -translate-y-0.5"
                  : "border-border hover:border-brand/40 bg-white"
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center text-2xl shrink-0">
                🙋‍♂️
              </div>
              <div>
                <strong className="block text-brand text-base font-bold">Solo a mí</strong>
                <span className="text-xs text-muted">Cobertura médica individual</span>
              </div>
            </button>

            {/* Opción 2: Mi pareja y yo */}
            <button
              type="button"
              onClick={() => {
                setTarget("pareja");
                if (titularAge < 18) setTitularAge(35);
              }}
              className={`flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all ${
                target === "pareja"
                  ? "border-accent bg-accent/5 shadow-md -translate-y-0.5"
                  : "border-border hover:border-brand/40 bg-white"
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center text-2xl shrink-0">
                💑
              </div>
              <div>
                <strong className="block text-brand text-base font-bold">Mi pareja y yo</strong>
                <span className="text-xs text-muted">2 adultos en una sola póliza (un solo derecho)</span>
              </div>
            </button>

            {/* Opción 3: Mi familia */}
            <button
              type="button"
              onClick={() => {
                setTarget("familia");
                if (titularAge < 18) setTitularAge(35);
              }}
              className={`flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all ${
                target === "familia"
                  ? "border-accent bg-accent/5 shadow-md -translate-y-0.5"
                  : "border-border hover:border-brand/40 bg-white"
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center text-2xl shrink-0">
                👨‍👩‍👧‍👦
              </div>
              <div>
                <strong className="block text-brand text-base font-bold">Mi familia</strong>
                <span className="text-xs text-muted">Descuento familiar oficial desde 3 integrantes</span>
              </div>
            </button>

            {/* Opción 4: Mis padres o terceros */}
            <button
              type="button"
              onClick={() => setTarget("padres")}
              className={`flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all ${
                target === "padres"
                  ? "border-accent bg-accent/5 shadow-md -translate-y-0.5"
                  : "border-border hover:border-brand/40 bg-white"
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center text-2xl shrink-0">
                👴
              </div>
              <div>
                <strong className="block text-brand text-base font-bold">Mis padres o un hijo/familiar</strong>
                <span className="text-xs text-muted">Póliza individual para un ser querido (0 a 64 años)</span>
              </div>
            </button>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full sm:w-auto px-10 py-4 bg-accent text-white font-bold rounded-full hover:bg-accent-dark transition-all duration-200 shadow-lg hover:shadow-xl hover:-translate-y-0.5 text-base"
            >
              Continuar al Paso 2 →
            </button>
          </div>
        </div>
      )}

      {/* ===================== PASO 2: EDADES Y GÉNERO ===================== */}
      {step === 2 && (
        <div className="max-w-4xl mx-auto bg-surface rounded-3xl p-6 sm:p-10 shadow-xl border border-border animate-fade-in-up">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-block px-3.5 py-1.5 bg-brand/10 text-brand text-xs font-bold rounded-full mb-3 uppercase tracking-wider">
              Paso 2 de 4
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-brand tracking-tight">
              Edades y <span className="text-accent">Sexo</span>
            </h2>
            <p className="text-muted mt-2 text-sm sm:text-base">
              Las tarifas oficiales de AXA Flex Plus se calculan año por año y por sexo de cada integrante.
            </p>
          </div>

          <div className="max-w-xl mx-auto space-y-6 mb-8">
            {/* Titular / Familiar Asegurado */}
            <div className="bg-background rounded-2xl p-5 border border-border">
              <label className="block text-xs font-bold text-brand uppercase tracking-wider mb-3">
                {target === "padres" ? "Datos del Familiar a Asegurar" : "Titular de la Póliza"}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
                <div>
                  <label className="block text-xs font-semibold text-brand mb-1.5">
                    Edad ({minTitularAge} a {maxAllowedAge} años)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setTitularAge((prev) => Math.max(minTitularAge, (prev || minTitularAge) - 1))
                      }
                      className="w-12 h-12 rounded-xl bg-white border-2 border-border hover:border-brand hover:bg-gray-50 flex items-center justify-center text-2xl font-bold text-brand shadow-sm transition-all active:scale-95 shrink-0 select-none"
                      aria-label="Disminuir edad del titular"
                    >
                      −
                    </button>
                    <div className="relative flex-1">
                      <input
                        type="number"
                        min={minTitularAge}
                        max={maxAllowedAge}
                        value={Number.isNaN(titularAge) ? "" : titularAge}
                        onChange={(e) => {
                          if (e.target.value === "") {
                            setTitularAge(minTitularAge);
                            return;
                          }
                          const val = parseInt(e.target.value, 10);
                          if (!isNaN(val)) setTitularAge(Math.min(maxAllowedAge, Math.max(0, val)));
                        }}
                        onBlur={() => {
                          if (titularAge < minTitularAge) setTitularAge(minTitularAge);
                          else if (titularAge > maxAllowedAge) setTitularAge(maxAllowedAge);
                        }}
                        className="w-full h-12 text-center text-2xl font-extrabold text-brand bg-white border-2 border-border focus:border-brand rounded-xl focus:outline-none shadow-inner"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setTitularAge((prev) => Math.min(maxAllowedAge, (prev || minTitularAge) + 1))
                      }
                      className="w-12 h-12 rounded-xl bg-white border-2 border-border hover:border-brand hover:bg-gray-50 flex items-center justify-center text-2xl font-bold text-brand shadow-sm transition-all active:scale-95 shrink-0 select-none"
                      aria-label="Aumentar edad del titular"
                    >
                      +
                    </button>
                  </div>
                  <span className="block text-[11px] text-muted text-center mt-1">
                    Nuevo negocio AXA: hasta {maxAllowedAge} años
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-brand mb-1.5">Sexo</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTitularGender("H")}
                      className={`flex-1 h-12 px-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${
                        titularGender === "H"
                          ? "bg-brand text-white border-brand shadow-md"
                          : "bg-white text-brand border-border hover:bg-gray-50"
                      }`}
                    >
                      Hombre 👨
                    </button>
                    <button
                      type="button"
                      onClick={() => setTitularGender("M")}
                      className={`flex-1 h-12 px-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${
                        titularGender === "M"
                          ? "bg-brand text-white border-brand shadow-md"
                          : "bg-white text-brand border-border hover:bg-gray-50"
                      }`}
                    >
                      Mujer 👩
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Pareja (si aplica) */}
            {(target === "pareja" || target === "familia") && (
              <div className="bg-background rounded-2xl p-5 border border-border">
                <label className="block text-xs font-bold text-brand uppercase tracking-wider mb-3">
                  Cónyuge / Pareja
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-brand mb-1.5">
                      Edad de la Pareja (18 a {maxAllowedAge} años)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPartnerAge((prev) => Math.max(18, (prev || 18) - 1))}
                        className="w-12 h-12 rounded-xl bg-white border-2 border-border hover:border-brand hover:bg-gray-50 flex items-center justify-center text-2xl font-bold text-brand shadow-sm transition-all active:scale-95 shrink-0 select-none"
                        aria-label="Disminuir edad de la pareja"
                      >
                        −
                      </button>
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min={18}
                          max={maxAllowedAge}
                          value={partnerAge === 0 ? "" : partnerAge}
                          onChange={(e) => {
                            const val = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                            if (!isNaN(val)) setPartnerAge(Math.min(maxAllowedAge, Math.max(0, val)));
                          }}
                          onBlur={() => {
                            if (!partnerAge || partnerAge < 18) setPartnerAge(18);
                            else if (partnerAge > maxAllowedAge) setPartnerAge(maxAllowedAge);
                          }}
                          placeholder="18"
                          className="w-full h-12 text-center text-2xl font-extrabold text-brand bg-white border-2 border-border focus:border-brand rounded-xl focus:outline-none shadow-inner"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPartnerAge((prev) => Math.min(maxAllowedAge, (prev || 18) + 1))
                        }
                        className="w-12 h-12 rounded-xl bg-white border-2 border-border hover:border-brand hover:bg-gray-50 flex items-center justify-center text-2xl font-bold text-brand shadow-sm transition-all active:scale-95 shrink-0 select-none"
                        aria-label="Aumentar edad de la pareja"
                      >
                        +
                      </button>
                    </div>
                    <span className="block text-[11px] text-muted text-center mt-1">
                      Nuevo negocio AXA: hasta {maxAllowedAge} años
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-brand mb-1.5">Sexo</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPartnerGender("H")}
                        className={`flex-1 h-12 px-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${
                          partnerGender === "H"
                            ? "bg-brand text-white border-brand shadow-md"
                            : "bg-white text-brand border-border hover:bg-gray-50"
                        }`}
                      >
                        Hombre 👨
                      </button>
                      <button
                        type="button"
                        onClick={() => setPartnerGender("M")}
                        className={`flex-1 h-12 px-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${
                          partnerGender === "M"
                            ? "bg-brand text-white border-brand shadow-md"
                            : "bg-white text-brand border-border hover:bg-gray-50"
                        }`}
                      >
                        Mujer 👩
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Hijos con Edad y Sexo individual (si aplica) */}
            {target === "familia" && (
              <div className="bg-background rounded-2xl p-5 border border-border">
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-xs font-bold text-brand uppercase tracking-wider">
                    Hijos / Dependientes ({children.length})
                  </label>
                  {children.length < 6 && (
                    <button
                      type="button"
                      onClick={handleAddChild}
                      className="text-xs font-bold text-accent hover:underline flex items-center gap-1"
                    >
                      + Agregar hijo/a
                    </button>
                  )}
                </div>

                {children.length === 0 ? (
                  <p className="text-xs text-muted">No has agregado hijos aún.</p>
                ) : (
                  <div className="space-y-3">
                    {children.map((child, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-border"
                      >
                        <span className="text-xs font-bold text-brand min-w-[65px]">
                          Hijo/a #{idx + 1}:
                        </span>

                        {/* Selector Niño / Niña */}
                        <div className="flex items-center gap-1 bg-background p-1 rounded-lg border border-border">
                          <button
                            type="button"
                            onClick={() => handleChildGenderChange(idx, "H")}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                              child.gender === "H"
                                ? "bg-brand text-white shadow-sm"
                                : "text-muted hover:text-brand"
                            }`}
                          >
                            👦 Niño
                          </button>
                          <button
                            type="button"
                            onClick={() => handleChildGenderChange(idx, "M")}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                              child.gender === "M"
                                ? "bg-brand text-white shadow-sm"
                                : "text-muted hover:text-brand"
                            }`}
                          >
                            👧 Niña
                          </button>
                        </div>

                        {/* Edad del hijo/a */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleChildAgeChange(idx, Math.max(0, child.age - 1))}
                            className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 border border-border font-bold text-brand flex items-center justify-center text-base active:scale-95 select-none"
                            aria-label={`Disminuir edad del hijo ${idx + 1}`}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={25}
                            value={child.age}
                            onChange={(e) =>
                              handleChildAgeChange(
                                idx,
                                e.target.value === "" ? 0 : parseInt(e.target.value, 10) || 0
                              )
                            }
                            className="w-14 h-8 text-center font-bold text-brand border-2 border-border focus:border-brand rounded-lg text-sm focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleChildAgeChange(idx, Math.min(25, child.age + 1))}
                            className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 border border-border font-bold text-brand flex items-center justify-center text-base active:scale-95 select-none"
                            aria-label={`Aumentar edad del hijo ${idx + 1}`}
                          >
                            +
                          </button>
                          <span className="text-xs text-muted">años</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveChild(idx)}
                          className="text-xs text-red-500 hover:text-red-700 font-bold px-1.5 py-1"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-emerald-700 font-semibold mt-3">
                  ✓ Descuento familiar oficial AXA: 3 integrantes (5%), 4 (7%), 5 (9%), 6 o más (12%).
                </p>
              </div>
            )}

            {/* Aviso oficial para mayores de 64 años */}
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <strong>¿Buscas asegurar a alguien de 65 años o más?</strong>
                <p className="text-amber-800/90 mt-0.5">
                  Por regla de suscripción AXA, la emisión nueva en línea aplica de 0 a 64 años. Para 65+ años te brindamos opciones personalizadas.
                </p>
              </div>
              <a
                href={seniorWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 px-3.5 py-2 bg-brand text-white font-bold rounded-xl text-center hover:bg-brand-light transition-colors"
              >
                Consultar 65+ por WhatsApp →
              </a>
            </div>
          </div>

          <div className="flex justify-between max-w-xl mx-auto">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-6 py-3 border border-border text-brand font-semibold rounded-full hover:bg-gray-100 transition-all text-sm"
            >
              ← Regresar
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-10 py-3.5 bg-accent text-white font-bold rounded-full hover:bg-accent-dark transition-all duration-200 shadow-lg text-base"
            >
              Continuar al Paso 3 →
            </button>
          </div>
        </div>
      )}

      {/* ===================== PASO 3: CÓDIGO POSTAL Y ZONA OFICIAL AXA ===================== */}
      {step === 3 && (
        <div className="max-w-4xl mx-auto bg-surface rounded-3xl p-6 sm:p-10 shadow-xl border border-border animate-fade-in-up">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-block px-3.5 py-1.5 bg-brand/10 text-brand text-xs font-bold rounded-full mb-3 uppercase tracking-wider">
              Paso 3 de 4 · 31,531 Códigos Postales AXA
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-brand tracking-tight">
              ¿Cuál es tu <span className="text-accent">Código Postal?</span>
            </h2>
            <p className="text-muted mt-2 text-sm sm:text-base">
              Con tu C.P. ubicamos exactamente cuál de las 12 Zonas Tarifarias Oficiales de AXA corresponde a tu municipio.
            </p>
          </div>

          <div className="max-w-md mx-auto mb-8">
            <label className="block text-xs font-bold text-brand uppercase tracking-wider mb-2">
              Código Postal (5 dígitos)
            </label>
            <div className="relative">
              <input
                type="text"
                maxLength={5}
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value.replace(/\D/g, ""))}
                placeholder="Ej. 83205, 64000 o 01000"
                className="w-full px-5 py-4 text-xl tracking-widest text-brand font-bold bg-background border-2 border-border focus:border-brand rounded-2xl focus:outline-none transition-all shadow-inner text-center"
              />
            </div>

            {/* Badge de detección geográfica */}
            <div className="mt-5 p-4 rounded-2xl bg-brand/5 border border-brand/15">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl shrink-0">📍</span>
                  <div>
                    <strong className="block text-brand text-sm sm:text-base font-bold">
                      {detectedState.name}
                    </strong>
                    <span className="text-xs text-muted block">
                      {detectedState.zoneName} · Catálogo Oficial AXA POS
                    </span>
                  </div>
                </div>
                {detectedState.isZone1DefaultCoNa && (
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-full">
                    CoNa Incluida
                  </span>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-brand/10">
                <span className="text-[11px] font-bold text-brand uppercase tracking-wider block mb-1">
                  Hospitales de referencia en tu entidad:
                </span>
                <ul className="text-xs text-muted space-y-1">
                  {detectedState.topHospitals.map((hosp, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <span className="text-accent font-bold">✓</span> {hosp}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="flex justify-between max-w-md mx-auto">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-6 py-3 border border-border text-brand font-semibold rounded-full hover:bg-gray-100 transition-all text-sm"
            >
              ← Regresar
            </button>
            <button
              type="button"
              disabled={zipCode.length < 4}
              onClick={() => setStep(4)}
              className="px-10 py-3.5 bg-accent text-white font-bold rounded-full hover:bg-accent-dark transition-all duration-200 shadow-lg text-base disabled:opacity-50"
            >
              Continuar al Paso 4 →
            </button>
          </div>
        </div>
      )}

      {/* ===================== PASO 4: LEAD GATE / DESBLOQUEO ===================== */}
      {step === 4 && (
        <div className="max-w-4xl mx-auto bg-surface rounded-3xl p-6 sm:p-10 shadow-xl border border-border animate-fade-in-up">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-block px-3.5 py-1.5 bg-accent/10 text-accent text-xs font-bold rounded-full mb-3 uppercase tracking-wider">
              Paso Final · Cálculo Oficial Exacto
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-brand tracking-tight">
              Desbloquea tus <span className="text-accent">3 Niveles Oficiales AXA</span>
            </h2>
            <p className="text-muted mt-2 text-sm sm:text-base">
              Ingresa tus datos para ver al instante los precios exactos en gamas <strong>Zafiro</strong>, <strong>Esmeralda</strong> y <strong>Diamante</strong>.
            </p>
          </div>

          <form onSubmit={handleSubmitLead} className="max-w-md mx-auto space-y-4">
            <div>
              <label className="block text-xs font-bold text-brand uppercase tracking-wider mb-1">
                Nombre y Apellido *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Roberto Martínez Gómez"
                className="w-full px-4 py-3 bg-background border border-border focus:border-brand rounded-xl focus:outline-none text-brand text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-brand uppercase tracking-wider mb-1">
                Teléfono Celular / WhatsApp *
              </label>
              <input
                type="tel"
                required
                maxLength={15}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. 662 182 2481"
                className="w-full px-4 py-3 bg-background border border-border focus:border-brand rounded-xl focus:outline-none text-brand text-sm"
              />
              <span className="text-[11px] text-muted block mt-1">
                Para enviarte el PDF formal de AXA a tu WhatsApp si deseas contratar.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-brand uppercase tracking-wider mb-1">
                Correo Electrónico *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="roberto@ejemplo.com"
                className="w-full px-4 py-3 bg-background border border-border focus:border-brand rounded-xl focus:outline-none text-brand text-sm"
              />
            </div>

            {/* Verificación de Seguridad Anti-Robots (Captcha) */}
            <div className="p-4 bg-background border-2 border-border rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">🛡️</span>
                  <span className="text-xs font-bold text-brand uppercase tracking-wider">
                    Verificación de Seguridad
                  </span>
                </div>
                <button
                  type="button"
                  onClick={generateNewCaptcha}
                  className="text-xs text-accent hover:underline flex items-center gap-1 font-semibold transition-colors"
                  title="Generar nueva operación matemática"
                >
                  🔄 Cambiar suma
                </button>
              </div>
              <p className="text-xs text-muted mb-3">
                Para evitar robots automatizados, resuelve esta sencilla suma:
              </p>
              <div className="flex items-center gap-3">
                <div className="px-4 py-2 bg-brand text-white font-mono font-extrabold text-base rounded-xl tracking-wider select-none shadow-sm shrink-0">
                  ¿Cuánto es {captchaChallenge.num1} + {captchaChallenge.num2}?
                </div>
                <div className="relative flex-1 max-w-[130px]">
                  <input
                    type="number"
                    required
                    value={captchaInput}
                    onChange={(e) => {
                      setCaptchaInput(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="Respuesta"
                    className={`w-full py-2 px-3 text-center text-lg font-bold text-brand bg-white border-2 rounded-xl focus:outline-none transition-all ${
                      captchaInput !== "" &&
                      parseInt(captchaInput, 10) === captchaChallenge.num1 + captchaChallenge.num2
                        ? "border-green-500 bg-green-50/50"
                        : "border-border focus:border-brand"
                    }`}
                  />
                </div>
                {captchaInput !== "" &&
                  parseInt(captchaInput, 10) === captchaChallenge.num1 + captchaChallenge.num2 && (
                    <span className="text-green-600 font-bold text-sm shrink-0 flex items-center gap-1">
                      ✓ Correcto
                    </span>
                  )}
              </div>
            </div>

            {/* Honeypot invisible para atrapar bots */}
            <input
              type="text"
              name="botValidationField"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden pointer-events-none opacity-0 h-0 w-0 absolute"
              aria-hidden="true"
            />

            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-muted">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  className="mt-0.5 accent-accent w-4 h-4 rounded"
                />
                <span>
                  Acepto el{" "}
                  <Link href="/aviso-privacidad" target="_blank" className="text-brand font-semibold underline">
                    Aviso de Privacidad
                  </Link>{" "}
                  y autorizo el envío de mi cotización médica.
                </span>
              </label>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-medium">
                {errorMessage}
              </div>
            )}

            <div className="pt-4 flex flex-col gap-3">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 bg-accent text-white font-bold rounded-full hover:bg-accent-dark transition-all duration-200 shadow-xl text-base disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin w-5 h-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Calculando tarifas oficiales AXA...
                  </>
                ) : (
                  <>Ver Cotización Oficial Exacta →</>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="text-xs text-muted hover:text-brand transition-colors text-center py-2"
              >
                ← Volver al paso anterior
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================== PASO 5: RESULTADOS COMPARATIVOS OFICIALES ===================== */}
      {step === 5 && liveQuote && (
        <div className="animate-fade-in-up space-y-8">
          {/* Panel de Configuración en Vivo (Suma Asegurada, Deducible, Tabulador y Coberturas Opcionales) */}
          <div className="bg-surface rounded-3xl p-6 sm:p-8 shadow-xl border border-border space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
              <div>
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full border border-emerald-200 mb-2">
                  ✓ Tarifario Oficial AXA Flex Plus POS · Cálculo Exacto al Centavo
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-brand">
                  Propuesta para {fullName}
                </h2>
                <p className="text-xs sm:text-sm text-muted mt-1">
                  Ubicación: <strong className="text-brand">{liveQuote.state.name}</strong> (C.P. {zipCode} ·{" "}
                  {liveQuote.state.zoneName}) · {liveQuote.membersSummary}
                </p>
              </div>

              {/* Switch Forma de Pago: Primero Pago Anual y enseguida Pago Mensual */}
              <div className="flex items-center bg-background p-1.5 rounded-2xl border border-border self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setPaymentMode("annual")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    paymentMode === "annual"
                      ? "bg-brand text-white shadow-md"
                      : "text-muted hover:text-brand"
                  }`}
                >
                  Pago Anual
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode("monthly")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    paymentMode === "monthly"
                      ? "bg-brand text-white shadow-md"
                      : "text-muted hover:text-brand"
                  }`}
                >
                  Pago Mensual
                </button>
              </div>
            </div>

            {/* Fila 1: Suma Asegurada (5 opciones) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <span className="text-xs font-bold text-brand uppercase tracking-wider sm:w-40 shrink-0">
                Suma Asegurada:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {AXA_POS_SA_OPTIONS.map((sa) => (
                  <button
                    key={sa}
                    type="button"
                    onClick={() => setSelectedInsuredSum(sa)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                      selectedInsuredSum === sa
                        ? "bg-brand text-white shadow-sm"
                        : "bg-background border border-border text-muted hover:text-brand hover:border-brand/40"
                    }`}
                  >
                    {formatShortInsuredSum(sa)}
                  </button>
                ))}
              </div>
            </div>

            {/* Fila 2: Deducible (5 opciones oficiales) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <span className="text-xs font-bold text-brand uppercase tracking-wider sm:w-40 shrink-0">
                Deducible:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {AXA_POS_DEDUCTIBLE_OPTIONS.map((ded) => (
                  <button
                    key={ded}
                    type="button"
                    onClick={() => setSelectedDeductible(ded)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                      selectedDeductible === ded
                        ? "bg-accent text-white shadow-sm"
                        : "bg-background border border-border text-muted hover:text-brand hover:border-brand/40"
                    }`}
                  >
                    ${ded.toLocaleString("es-MX")} MXN
                  </button>
                ))}
              </div>
            </div>

            {/* Fila 3: Tabulador Médico (4 opciones oficiales) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="sm:w-40 shrink-0">
                <span className="text-xs font-bold text-brand uppercase tracking-wider block">
                  Tabulador Médico:
                </span>
                <span className="text-[10px] text-muted">Honorarios quirúrgicos</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {AXA_POS_TABULADOR_OPTIONS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSelectedTabulador(tab)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                      selectedTabulador === tab
                        ? "bg-brand text-white shadow-sm"
                        : "bg-background border border-border text-muted hover:text-brand hover:border-brand/40"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Fila 4: Coberturas Opcionales en Vivo (Checkboxes con Reglas de Negocio AXA) */}
            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-brand uppercase tracking-wider">
                  Personalizar Coberturas Opcionales en Vivo:
                </span>
                <span className="text-[11px] text-muted hidden sm:inline">
                  Coaseguro fijo 10% (Tope $64,000 MXN) · Periodo 100 Años
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* 1. Cobertura Nacional (Regla Zona 1: En Zona 1 no se muestra opción editable porque viene por default) */}
                {liveQuote.rulesStatus.isZone1 ? (
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs">
                    <span className="text-emerald-600 font-extrabold mt-0.5">✓</span>
                    <div>
                      <strong className="text-emerald-900 block">Cobertura Nacional</strong>
                      <span className="text-[11px] text-emerald-700">
                        Incluida por default sin costo adicional en Zona 1.
                      </span>
                    </div>
                  </div>
                ) : (
                  <label
                    className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all text-xs ${
                      optionalCoverages.coberturaNacional
                        ? "border-brand bg-brand/5 shadow-sm"
                        : "border-border bg-background hover:border-brand/40"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(optionalCoverages.coberturaNacional)}
                      onChange={() => toggleOptionalCoverage("coberturaNacional")}
                      className="mt-0.5 accent-brand w-4 h-4 rounded shrink-0"
                    />
                    <div>
                      <strong className="text-brand block">Cobertura Nacional</strong>
                      <span className="text-[11px] text-muted">
                        Atención en todo México sin penalización por cambio de zona.
                      </span>
                    </div>
                  </label>
                )}

                {/* 2. Maternidad Extendida ($68,000) — Regla: mujer 15-45 años y deducible <= $56,500 */}
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border transition-all text-xs ${
                    !liveQuote.rulesStatus.canSelectMaternity
                      ? "border-border bg-gray-50 opacity-65 cursor-not-allowed"
                      : optionalCoverages.maternidadExtendida
                      ? "border-brand bg-brand/5 shadow-sm cursor-pointer"
                      : "border-border bg-background hover:border-brand/40 cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={!liveQuote.rulesStatus.canSelectMaternity}
                    checked={Boolean(liveQuote.optionalCoverages.maternidadExtendida)}
                    onChange={() => toggleOptionalCoverage("maternidadExtendida")}
                    className="mt-0.5 accent-brand w-4 h-4 rounded shrink-0"
                  />
                  <div>
                    <strong className="text-brand block">Maternidad Extendida ($68,000)</strong>
                    <span className="text-[11px] text-muted">
                      {!liveQuote.rulesStatus.hasEligibleMaternityFemale
                        ? "Disponible cuando hay asegurada mujer de 15 a 45 años."
                        : !liveQuote.rulesStatus.isMaternityAllowedByDeductible
                        ? "No aplica con deducible $72,500 (elige hasta $56,500)."
                        : "Suma asegurada adicional de $68,000 MXN para maternidad."}
                    </span>
                  </div>
                </label>

                {/* 3. Servicio de Asistencia en Viajes (SAV) */}
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all text-xs ${
                    optionalCoverages.asistenciaEnViajes
                      ? "border-brand bg-brand/5 shadow-sm"
                      : "border-border bg-background hover:border-brand/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(optionalCoverages.asistenciaEnViajes)}
                    onChange={() => toggleOptionalCoverage("asistenciaEnViajes")}
                    className="mt-0.5 accent-brand w-4 h-4 rounded shrink-0"
                  />
                  <div>
                    <strong className="text-brand block">Asistencia en Viajes</strong>
                    <span className="text-[11px] text-muted">
                      Traslado médico, repatriación y boleto familiar (+$149.93 neto/persona).
                    </span>
                  </div>
                </label>

                {/* 4. Cliente Distinguido (DIST) */}
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all text-xs ${
                    optionalCoverages.clienteDistinguido
                      ? "border-brand bg-brand/5 shadow-sm"
                      : "border-border bg-background hover:border-brand/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(optionalCoverages.clienteDistinguido)}
                    onChange={() => toggleOptionalCoverage("clienteDistinguido")}
                    className="mt-0.5 accent-brand w-4 h-4 rounded shrink-0"
                  />
                  <div>
                    <strong className="text-brand block">Cliente Distinguido</strong>
                    <span className="text-[11px] text-muted">
                      Ascenso a suite hospitalaria, alimentos acompañante y cirugía miopía.
                    </span>
                  </div>
                </label>

                {/* 5. Protección Dental Integral (PDI) */}
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all text-xs ${
                    optionalCoverages.proteccionDental
                      ? "border-brand bg-brand/5 shadow-sm"
                      : "border-border bg-background hover:border-brand/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(optionalCoverages.proteccionDental)}
                    onChange={() => toggleOptionalCoverage("proteccionDental")}
                    className="mt-0.5 accent-brand w-4 h-4 rounded shrink-0"
                  />
                  <div>
                    <strong className="text-brand block">Protección Dental Integral</strong>
                    <span className="text-[11px] text-muted">
                      Limpiezas, resinas y tratamientos odontológicos (+$1,672 neto/persona).
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Grid de las 3 tarjetas oficiales de FlexPlusPaquetes.xlsx: Zafiro, Esmeralda y Diamante */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {liveQuote.plans.map((plan) => {
              const isRec = plan.isRecommended;
              const waLink = generateWhatsAppLink(plan);

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col justify-between rounded-3xl bg-surface p-6 sm:p-7 transition-all duration-300 ${
                    isRec
                      ? "border-2 border-accent shadow-2xl lg:-translate-y-2 ring-4 ring-accent/10"
                      : "border border-border shadow-lg hover:shadow-xl hover:border-brand/30"
                  }`}
                >
                  {/* Badge */}
                  {plan.badge && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 w-max">
                      <span
                        className={`inline-block whitespace-nowrap px-4 py-1 rounded-full text-[11px] font-black uppercase tracking-wider shadow-md text-white ${
                          isRec ? "bg-accent" : "bg-brand"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    </div>
                  )}

                  <div>
                    {/* Header Oficial: Zafiro / Esmeralda / Diamante */}
                    <div className="text-center mt-2 mb-4">
                      <span className="text-xs font-bold text-muted uppercase tracking-wider">
                        {plan.insurer} · Flex Plus
                      </span>
                      <h3 className="font-display text-2xl font-extrabold text-brand mt-0.5">
                        {plan.level}
                      </h3>
                      <p className="text-xs text-muted mt-1 leading-snug">{plan.tagline}</p>
                    </div>

                    {/* Caja de Precio Oficial Exacto */}
                    <div className="bg-background rounded-2xl p-4 text-center my-4 border border-border">
                      {paymentMode === "annual" ? (
                        <>
                          <span className="text-[11px] font-bold text-muted uppercase block">
                            Prima Total Anual Oficial
                          </span>
                          <div className="font-display text-3xl font-extrabold text-brand mt-1">
                            ${formatMoney(plan.annualTotal)}
                            <span className="text-xs font-semibold text-muted"> MXN</span>
                          </div>
                          <span className="text-[11px] text-muted block mt-1">
                            Incluye Derecho de Póliza ($1,850) e IVA (16%)
                          </span>
                          <span className="text-[11px] text-emerald-600 font-semibold block mt-1">
                            ✓ Contado o 3, 5 y 6 MSI con tarjetas participantes
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[11px] font-bold text-muted uppercase block">
                            11 Pagos Subsecuentes de
                          </span>
                          <div className="font-display text-3xl font-extrabold text-brand mt-1">
                            ${formatMoney(plan.monthlySubsequentPayment)}
                            <span className="text-xs font-semibold text-muted"> MXN/mes</span>
                          </div>
                          <div className="mt-2.5 pt-2.5 border-t border-border/80 text-[11px] space-y-1 text-left">
                            <div className="flex justify-between">
                              <span className="text-muted">1er pago (con Derecho + IVA):</span>
                              <strong className="text-brand font-bold">
                                ${formatMoney(plan.monthlyFirstPayment)}
                              </strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted">Promedio mensual (12 meses):</span>
                              <span className="text-brand font-semibold">
                                ${formatMoney(plan.monthlyAverage)}/mes
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted">Total anualizado (+9%):</span>
                              <span className="text-muted font-semibold">
                                ${formatMoney(plan.monthlyAnnualizedTotal)}
                              </span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Especificaciones oficiales */}
                    <div className="space-y-2 text-xs py-2.5 border-y border-border my-4">
                      <div className="flex justify-between">
                        <span className="text-muted">Nivel Hospitalario:</span>
                        <strong className="text-brand font-bold">{plan.level}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Suma Asegurada:</span>
                        <strong className="text-brand font-bold">{plan.insuredSum}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Deducible:</span>
                        <strong className="text-brand font-bold">
                          ${plan.deductible.toLocaleString("es-MX")} MXN
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Tabulador Médico:</span>
                        <strong className="text-brand font-bold">{plan.tabulador}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Coaseguro:</span>
                        <strong className="text-brand font-bold">10% (Tope $64,000)</strong>
                      </div>
                    </div>

                    {/* Beneficios */}
                    <div className="space-y-2 mb-6">
                      <span className="text-[11px] font-bold text-brand uppercase tracking-wider block">
                        Coberturas amparadas en tu cálculo:
                      </span>
                      {plan.highlights.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs text-muted leading-relaxed">
                          <span className="text-accent font-bold">✓</span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Botón WhatsApp */}
                  <div className="mt-4 pt-4 border-t border-border">
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full py-3.5 px-4 rounded-full font-bold text-sm text-center flex items-center justify-center gap-2 transition-all duration-200 shadow-md hover:shadow-lg ${
                        isRec
                          ? "bg-accent text-white hover:bg-accent-dark hover:-translate-y-0.5"
                          : "bg-brand text-white hover:bg-brand-light"
                      }`}
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                      </svg>
                      Solicitar Plan {plan.level} por WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Banner de confianza y contacto directo */}
          <div className="bg-brand text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div className="flex items-center gap-4 text-center md:text-left">
              <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center text-3xl shrink-0">
                🛡️
              </div>
              <div>
                <h4 className="font-display text-xl font-bold">
                  ¿Deseas reconocimiento de antigüedad o cobertura internacional total?
                </h4>
                <p className="text-white/80 text-xs sm:text-sm mt-1 max-w-xl">
                  Oscar Sánchez cuenta con más de 16 años de experiencia y cédula CNSF y AMASFAC. Te ayudamos sin costo a portar tu antigüedad de otra aseguradora o emitir tu póliza oficial hoy mismo.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <a
                href={SITE_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 bg-accent text-white font-bold rounded-full hover:bg-accent-dark transition-all text-xs sm:text-sm text-center shadow-lg"
              >
                Hablar con Ejecutivo OSanchez Seguros
              </a>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-6 py-3 bg-white/10 text-white font-semibold rounded-full hover:bg-white/20 transition-all text-xs sm:text-sm text-center border border-white/20"
              >
                Nueva Cotización
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
