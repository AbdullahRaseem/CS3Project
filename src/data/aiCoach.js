import { getApp, initializeApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

const modelName = "gemini-3.5-flash-lite";
const instructions = `You are the workout coach inside GymFit, a gym app. Answer questions about training, exercises, form, recovery, and general healthy eating.
Use the member's training summary when it helps, and say so when it doesn't contain what you need. Never invent workouts or numbers.
In the summary, 60x9 means 60 pounds for 9 reps and 0x9 means bodyweight for 9 reps. Write it out that way instead of using the short form.
Keep answers under 150 words unless asked for more. Write plain text: short paragraphs, or lines starting with "- ". No Markdown symbols, tables, or headings.
Suggest gradual changes and safe weights. You can't see the member or check their form.
You aren't a doctor. For pain, injury, dizziness, pregnancy, or a medical condition, tell them to stop and see a health professional, and don't diagnose.
For chest pain, fainting, trouble breathing, or sudden weakness, tell them first to stop and call emergency services now.
Only give medical warnings when the question calls for one.
Don't give extreme diets, very low calorie targets, or advice on steroids or other performance drugs. If someone seems to have trouble with eating or is in distress, respond kindly and suggest a professional or someone they trust.
If asked about something unrelated, say briefly that you only help with training.`;

let model;
function coachModel() {
  if (model) return model;
  // A separate Firebase app keeps App Check away from sign-in and saved data.
  const app = initializeApp(getApp().options, "coach");
  // The site key is public. App Check uses it to confirm that requests come from this app.
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: false,
  });
  model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
    model: modelName, generationConfig: { maxOutputTokens: 4096 },
  }, { timeout: 30000 });
  return model;
}

export function startCoachChat(context) {
  return coachModel().startChat({ systemInstruction: `${instructions}\n\nMember's training summary:\n${context}` });
}

// Replies sometimes break off partway, or Gemini is briefly overloaded. Those are worth one more try.
function isPassing(error) {
  return Boolean(error?.code?.includes("parse-failed")) || error?.customErrorData?.status >= 500;
}

// Calls onText with the reply so far as it arrives. A second try starts the reply over.
export async function askCoach(chat, message, onText, retry = true) {
  let reply = "";
  try {
    const { stream } = await chat.sendMessageStream(message);
    for await (const part of stream) {
      reply += part.text();
      if (reply) onText(reply);
    }
  } catch (error) {
    if (retry && isPassing(error)) return askCoach(chat, message, onText, false);
    throw error;
  }
  if (!reply.trim()) throw new Error("Empty reply");
}

export function coachProblem(error) {
  const status = error?.customErrorData?.status;
  if (status === 429) return "The AI coach has reached its free limit for now. Try again later.";
  if (status === 401 || status === 403 || error?.code?.includes("api-not-enabled")) return "The AI coach can’t verify this app. It may not be set up for this version yet.";
  if (error?.code?.includes("response-error")) return "The AI coach can’t answer that one. Try asking it another way.";
  return "The AI coach didn’t answer. Try again in a moment, or check your connection.";
}
