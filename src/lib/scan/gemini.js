/**
 * Optional fallback: asks Google Gemini to identify the card from the crop.
 * Only used when the user has saved their own API key in the settings and
 * explicitly taps the button. The key never leaves the device except in this
 * request to Google.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';

async function canvasToBase64(canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Returns { number, name, club, type } as read by Gemini (any may be null).
 */
export async function identifyWithGemini(canvas, { apiKey, model = DEFAULT_GEMINI_MODEL, setName }) {
  const prompt =
    `Das Bild zeigt eine Topps Match Attax Sammelkarte (${setName}). ` +
    'Lies die Kartennummer (z. B. "195", "LE4", "FE-12", "U-3", "C-7"), den Namen des Spielers ' +
    'oder Kartentitel, den Verein und den Kartentyp (z. B. Limited Edition, Star Spieler, Club 100, Icons Gold). ' +
    'Antworte nur mit JSON. Unbekannte Felder sind null.';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [
          { parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: await canvasToBase64(canvas) } }] }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              number: { type: 'STRING', nullable: true },
              name: { type: 'STRING', nullable: true },
              club: { type: 'STRING', nullable: true },
              type: { type: 'STRING', nullable: true }
            }
          }
        }
      })
    }
  );
  if (!res.ok) {
    let msg = `Gemini-Fehler ${res.status}`;
    try { msg += ': ' + (await res.json()).error.message; } catch { /* ignore */ }
    throw new Error(msg);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Gemini hat keine lesbare Antwort geliefert.');
  }
}

/** Turns Gemini's answer into text the normal matcher understands. */
export function geminiToText(r) {
  return [r?.number, r?.name, r?.club, r?.type].filter(Boolean).join('\n');
}
