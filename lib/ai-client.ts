export async function generateAIText(prompt: string): Promise<string> {
  const response = await fetch("/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "AI generation failed.");
  if (typeof result?.data?.text !== "string" || !result.data.text.trim()) {
    throw new Error("AI provider returned no text.");
  }
  return result.data.text.trim();
}
