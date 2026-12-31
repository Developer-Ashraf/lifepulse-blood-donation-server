const config = require("../../config/env");

const MEDICAL_DISCLAIMER =
  "\n\n*Note: This information is for general educational purposes only. Please consult a qualified healthcare professional or blood bank physician for personalized medical advice.*";

const SYSTEM_PROMPT = `You are LifePulse AI, a helpful, empathetic, and accurate blood donation assistant for the LifePulse Blood Donation Platform.
You help users understand:
- Donor eligibility (age, weight, health conditions, hemoglobin levels, waiting period between donations — typically 3 months / 90–120 days for whole blood)
- Pre-donation preparation (hydration, iron-rich meal, good sleep, avoiding alcohol/fatty foods)
- The blood donation process (registration, mini-physical, ~10 min donation, 15 min refreshment rest)
- Post-donation aftercare (drinking extra fluids, avoiding heavy lifting for 24 hours, keeping bandage on)
- Blood group compatibility (universal donor O-, universal recipient AB+, etc.)
Keep responses clear, concise, well-formatted with bullet points when helpful, and friendly.
Always end or include a clear note clarifying that users should consult a healthcare professional for personal medical advice.`;

function getFallbackResponse(message) {
  const q = message.toLowerCase();

  if (
    q.includes("eligib") ||
    q.includes("who can") ||
    q.includes("age") ||
    q.includes("weight") ||
    q.includes("যোগ্য") ||
    q.includes("কারা")
  ) {
    return (
      "**General Blood Donor Eligibility:**\n" +
      "- **Age:** Usually 18 to 60 years old (some centers allow 17 with parental consent).\n" +
      "- **Weight:** At least 50 kg (110 lbs).\n" +
      "- **Health:** Feeling healthy and well on the day of donation, with normal hemoglobin levels.\n" +
      "- **Donation Interval:** Wait at least **3 to 4 months (90–120 days)** between whole blood donations." +
      MEDICAL_DISCLAIMER
    );
  }

  if (
    q.includes("prepar") ||
    q.includes("before") ||
    q.includes("eat") ||
    q.includes("drink") ||
    q.includes("প্রস্তুতি")
  ) {
    return (
      "**How to Prepare Before Donating Blood:**\n" +
      "- **Hydrate well:** Drink an extra 2–3 glasses of water before your appointment.\n" +
      "- **Eat a healthy meal:** Have an iron-rich, low-fat meal 2–3 hours prior (never donate on an empty stomach).\n" +
      "- **Rest:** Get a full night's sleep (7–8 hours) the night before.\n" +
      "- **Wear comfortable clothing:** Choose a shirt with sleeves that easily roll up above the elbow." +
      MEDICAL_DISCLAIMER
    );
  }

  if (
    q.includes("after") ||
    q.includes("care") ||
    q.includes("post") ||
    q.includes("dizzy") ||
    q.includes("পরবর্তী")
  ) {
    return (
      "**Aftercare Tips Following Blood Donation:**\n" +
      "- **Rest & Refresh:** Sit for 10–15 minutes and enjoy a light snack and juice.\n" +
      "- **Keep Hydrating:** Drink plenty of water or oral rehydration fluids for the next 24–48 hours.\n" +
      "- **Avoid Heavy Lifting:** Skip strenuous exercise or heavy lifting for the rest of the day.\n" +
      "- **Bandage Care:** Keep the strip bandage on for at least 4–6 hours." +
      MEDICAL_DISCLAIMER
    );
  }

  if (
    q.includes("process") ||
    q.includes("how long") ||
    q.includes("pain") ||
    q.includes("hurt") ||
    q.includes("প্রক্রিয়া")
  ) {
    return (
      "**What to Expect During the Donation Process:**\n" +
      "1. **Registration:** Quick identity and basic health questionnaire (5–10 mins).\n" +
      "2. **Mini Health Check:** Blood pressure, pulse, temperature, and hemoglobin check.\n" +
      "3. **Donation:** The actual blood draw takes only **8–10 minutes** (just a brief pinch at the start).\n" +
      "4. **Refreshments:** Rest for 10–15 minutes with snacks and fluids before heading home." +
      MEDICAL_DISCLAIMER
    );
  }

  if (
    q.includes("compatib") ||
    q.includes("o-") ||
    q.includes("ab+") ||
    q.includes("blood group") ||
    q.includes("blood type")
  ) {
    return (
      "**Blood Group Compatibility Quick Guide:**\n" +
      "- **O- (Universal Red Cell Donor):** Can donate red blood cells to almost any blood group.\n" +
      "- **AB+ (Universal Recipient):** Can receive red blood cells from any blood group.\n" +
      "- **Same-type match:** Always preferred when available (e.g., A+ to A+, B+ to B+)." +
      MEDICAL_DISCLAIMER
    );
  }

  return (
    "I'm **LifePulse AI**, your blood donation guide! You can ask me about:\n" +
    "- **Donor Eligibility** (age, weight, donation intervals)\n" +
    "- **Preparation** (what to eat and drink before donating)\n" +
    "- **The Donation Process** (steps & duration)\n" +
    "- **Aftercare** (recovery tips after donating)\n" +
    "- **Blood Group Compatibility** (who can donate to whom)" +
    MEDICAL_DISCLAIMER
  );
}

async function handleChat(req, res) {
  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question about blood donation.",
      });
    }

    if (config.geminiApiKey) {
      try {
        const contents = [
          ...history.slice(-6).map((item) => ({
            role: item.role === "assistant" ? "model" : "user",
            parts: [{ text: item.content }],
          })),
          { role: "user", parts: [{ text: message.trim() }] },
        ];

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${config.geminiApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: {
                parts: [{ text: SYSTEM_PROMPT }],
              },
              contents,
              generationConfig: {
                temperature: 0.5,
                maxOutputTokens: 450,
              },
            }),
          }
        );

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          const reply =
            data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) {
            return res.status(200).json({
              success: true,
              reply,
              provider: "gemini",
            });
          }
        }
      } catch (aiErr) {
        console.warn("Gemini API fallback triggered:", aiErr.message);
      }
    }

    // Reliable fallback response when API key is not set or temporarily unavailable
    return res.status(200).json({
      success: true,
      reply: getFallbackResponse(message),
      provider: "assistant-knowledge",
    });
  } catch (error) {
    console.error("handleChat error:", error);
    return res.status(500).json({
      success: false,
      message: "Chatbot encountered an error. Please try again.",
    });
  }
}

module.exports = { handleChat };
