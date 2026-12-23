import { NextResponse } from "next/server";
import { z } from "zod";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { addLeadHistoryEntry } from "@/lib/firebase/firestore";
import { sendEmailNotification } from "@/lib/email";
import {
  calculateNationalQuote,
  formatShortInsuredSum,
} from "@/lib/calculators/nationalQuoterEngine";

const quoterRequestSchema = z.object({
  fullName: z.string().min(2, "El nombre es obligatorio"),
  phone: z.string().min(10, "El teléfono debe tener al menos 10 dígitos"),
  email: z.string().email("Ingresa un correo electrónico válido"),
  target: z.enum(["solo", "pareja", "familia", "padres"]),
  titularAge: z.number().min(0).max(64),
  titularGender: z.enum(["H", "M"]),
  partnerAge: z.number().min(18).max(64).optional(),
  partnerGender: z.enum(["H", "M"]).optional(),
  children: z
    .array(
      z.object({
        age: z.number().min(0).max(64),
        gender: z.enum(["H", "M"]),
      })
    )
    .optional(),
  childrenAges: z.array(z.number().min(0).max(64)).optional(),
  zipCode: z.string().min(4).max(10),
  deductible: z.number().default(27500),
  insuredSum: z.number().default(96500000),
  tabulador: z.enum(["Cedro", "Caoba", "Roble", "Roble +50%"]).default("Roble"),
  optionalCoverages: z
    .object({
      coberturaNacional: z.boolean().optional(),
      maternidadExtendida: z.boolean().optional(),
      asistenciaEnViajes: z.boolean().optional(),
      proteccionDental: z.boolean().optional(),
      clienteDistinguido: z.boolean().optional(),
    })
    .optional(),
  botField: z.string().optional(),
  captchaAnswer: z.number().optional(),
  captchaQuestion: z.string().optional(),
});

function formatMXN(amount: number): string {
  return amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validatedData = quoterRequestSchema.parse(body);

    // Validación Anti-Robots (Honeypot + Captcha)
    if (validatedData.botField && validatedData.botField.trim() !== "") {
      return NextResponse.json(
        { success: false, error: "Detección de bot activada." },
        { status: 400 }
      );
    }

    if (validatedData.captchaQuestion && validatedData.captchaAnswer !== undefined) {
      const parts = validatedData.captchaQuestion.split("+").map((s) => parseInt(s.trim(), 10));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        const expected = parts[0] + parts[1];
        if (validatedData.captchaAnswer !== expected) {
          return NextResponse.json(
            { success: false, error: "Respuesta de verificación de seguridad incorrecta." },
            { status: 400 }
          );
        }
      }
    }

    // 1. Calcular cotización actuarial exacta AXA Flex Plus POS 202607
    const calculation = calculateNationalQuote({
      target: validatedData.target,
      titularAge: validatedData.titularAge,
      titularGender: validatedData.titularGender,
      partnerAge: validatedData.partnerAge,
      partnerGender: validatedData.partnerGender,
      children: validatedData.children,
      childrenAges: validatedData.childrenAges,
      zipCode: validatedData.zipCode,
      deductible: validatedData.deductible,
      insuredSum: validatedData.insuredSum,
      tabulador: validatedData.tabulador,
      optionalCoverages: validatedData.optionalCoverages,
    });

    const cleanPhone = validatedData.phone.replace(/\D/g, "");
    const planZafiro = calculation.plans[0];
    const planEsmeralda = calculation.plans[1];
    const planDiamante = calculation.plans[2];
    const saText = formatShortInsuredSum(calculation.insuredSum);

    // 2. Guardar prospecto en Firestore (Colección leads)
    const leadDoc = {
      fullName: validatedData.fullName,
      phone: cleanPhone,
      email: validatedData.email,
      insuranceType: "gmm",
      source: "Cotizador Web Nacional AXA POS",
      status: "new",
      priority: "hot",
      score: 90,
      city: calculation.state.name,
      state: calculation.state.name,
      zipCode: validatedData.zipCode,
      privacyConsent: true,
      notes: `Cotización exacta AXA Flex Plus POS para ${calculation.membersSummary}. Estado: ${calculation.state.name} (${calculation.state.zoneName}). SA: ${saText}, Deducible: $${calculation.deductible.toLocaleString("es-MX")}, Tabulador: ${calculation.tabulador}. Esmeralda: $${formatMXN(planEsmeralda.annualTotal)} MXN/año (Mensual: 1er pago $${formatMXN(planEsmeralda.monthlyFirstPayment)} + 11 de $${formatMXN(planEsmeralda.monthlySubsequentPayment)}). Zafiro: $${formatMXN(planZafiro.annualTotal)}. Diamante: $${formatMXN(planDiamante.annualTotal)}.`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      privacyConsentDate: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, "leads"), leadDoc);

    // Auto-registrar en timeline de CRM
    await addLeadHistoryEntry(docRef.id, {
      type: "quote",
      note: `Prospecto cotizó AXA Flex Plus POS. ${calculation.state.name} (${calculation.state.zoneName}). ${calculation.membersSummary}. SA ${saText} · Ded $${calculation.deductible.toLocaleString("es-MX")} · Tab ${calculation.tabulador}.`,
    });

    // 3. Enviar email de notificación al buzón oficial de Oscar
    const emailSubject = `🔴 NUEVO LEAD AXA POS: ${validatedData.fullName} cotizó GMM en ${calculation.state.name}`;
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #202F71; color: #ffffff; padding: 24px; text-align: center;">
          <h1 style="margin: 0; font-size: 20px;">🛡️ Nuevo Prospecto — Cotizador Oficial AXA Flex Plus POS</h1>
          <p style="margin: 8px 0 0 0; font-size: 14px; opacity: 0.9;">O Sanchez Seguros · Tarifa Oficial 202607</p>
        </div>
        <div style="padding: 24px; background-color: #ffffff;">
          <h2 style="font-size: 16px; color: #D32020; margin-top: 0;">Datos del Prospecto</h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
            <tr><td style="padding: 6px 0; font-weight: bold; width: 150px;">Nombre:</td><td>${validatedData.fullName}</td></tr>
            <tr><td style="padding: 6px 0; font-weight: bold;">Teléfono / WA:</td><td><a href="https://wa.me/52${cleanPhone}" style="color: #25D366; font-weight: bold; text-decoration: none;">+52 ${cleanPhone} (Abrir en WhatsApp)</a></td></tr>
            <tr><td style="padding: 6px 0; font-weight: bold;">Correo:</td><td><a href="mailto:${validatedData.email}" style="color: #202F71;">${validatedData.email}</a></td></tr>
            <tr><td style="padding: 6px 0; font-weight: bold;">Ubicación:</td><td><strong>${calculation.state.name}</strong> (C.P. ${validatedData.zipCode} · ${calculation.state.zoneName})</td></tr>
            <tr><td style="padding: 6px 0; font-weight: bold;">Integrantes:</td><td>${calculation.membersSummary}</td></tr>
            <tr><td style="padding: 6px 0; font-weight: bold;">Parámetros Base:</td><td>SA ${saText} · Deducible $${calculation.deductible.toLocaleString("es-MX")} · Tabulador ${calculation.tabulador}</td></tr>
          </table>

          <h3 style="font-size: 15px; color: #202F71; border-bottom: 2px solid #f1f5f9; padding-bottom: 6px;">Tarifas Oficiales AXA Mostradas (IVA y Derecho incluidos):</h3>
          <ul style="font-size: 13px; line-height: 1.7; color: #475569;">
            <li><strong>Zafiro:</strong> $${formatMXN(planZafiro.annualTotal)} MXN/año (Mensual: 1er pago $${formatMXN(planZafiro.monthlyFirstPayment)} + 11 de $${formatMXN(planZafiro.monthlySubsequentPayment)})</li>
            <li><strong>Esmeralda (Recomendado):</strong> $${formatMXN(planEsmeralda.annualTotal)} MXN/año (Mensual: 1er pago $${formatMXN(planEsmeralda.monthlyFirstPayment)} + 11 de $${formatMXN(planEsmeralda.monthlySubsequentPayment)})</li>
            <li><strong>Diamante:</strong> $${formatMXN(planDiamante.annualTotal)} MXN/año (Mensual: 1er pago $${formatMXN(planDiamante.monthlyFirstPayment)} + 11 de $${formatMXN(planDiamante.monthlySubsequentPayment)})</li>
          </ul>

          <div style="margin-top: 24px; text-align: center;">
            <a href="https://wa.me/52${cleanPhone}?text=Hola%20${encodeURIComponent(validatedData.fullName)}%2C%20soy%20Oscar%20S%C3%A1nchez%20de%20OSanchez%20Seguros.%20Vi%20tu%20cotizaci%C3%B3n%20oficial%20de%20AXA%20Flex%20Plus%20para%20${encodeURIComponent(calculation.state.name)}.%20%C2%BFEn%20qu%C3%A9%20momento%20podemos%20platicar%20para%20afinar%20los%20detalles%20de%20tu%20p%C3%B3liza%3F" 
               style="display: inline-block; background-color: #25D366; color: white; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold; font-size: 14px;">
              Contactar por WhatsApp ahora 💬
            </a>
          </div>
        </div>
      </div>
    `;

    sendEmailNotification(emailSubject, emailHtml).catch((err) =>
      console.error("Error enviando email de cotizador nacional:", err)
    );

    return NextResponse.json({
      success: true,
      leadId: docRef.id,
      calculation,
    });
  } catch (error: any) {
    console.error("Error en /api/cotizador:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Datos incompletos o inválidos", details: error.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "Error al procesar la cotización. Intenta nuevamente." },
      { status: 500 }
    );
  }
}
